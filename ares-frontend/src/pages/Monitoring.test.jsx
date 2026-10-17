import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Monitoring from './Monitoring';

const stomp = vi.hoisted(() => ({ subscriptions: new Map(), clients: [] }));

vi.mock('sockjs-client', () => ({ default: vi.fn() }));
vi.mock('@stomp/stompjs', () => ({
  Client: class {
    constructor(config) {
      this.config = config;
      stomp.clients.push(this);
    }
    activate() {
      this.config.onConnect();
    }
    subscribe(destination, handler) {
      stomp.subscriptions.set(destination, handler);
    }
    deactivate() {
      return Promise.resolve();
    }
  },
}));
vi.mock('../router-hooks', () => ({ useNavigate: () => vi.fn() }));
vi.mock('../context/MissionContext', () => ({
  useMissions: () => ({
    missions: [{ id: 1, zones: [{ id: 2, zoneName: 'A 구역', robotId: 'robot-01' }] }],
  }),
}));
vi.mock('../components/AuthenticatedMjpeg', () => ({
  default: ({ onConnected }) => (
    <button type="button" data-testid="mjpeg-frame" onClick={() => onConnected?.()}>
      frame
    </button>
  ),
}));
vi.mock('../components/RobotController', () => ({
  default: ({ disabled, onStatus }) => (
    <div>
      <button type="button" data-testid="robot-control" disabled={disabled}>control</button>
      <button type="button" data-testid="stop-http-pending" onClick={() => onStatus?.({
        type: 'stopping', emergencyStop: true, message: '착지·정렬 중…',
      })}>http pending</button>
      <button type="button" data-testid="stop-http-success" onClick={() => onStatus?.({
        type: 'success', commandId: 'cmd-stop-race', message: 'HTTP APPLIED',
      })}>http success</button>
      <button type="button" data-testid="late-pending" onClick={() => onStatus?.({
        type: 'pending', commandId: 'cmd-stop-race', message: 'late pending',
      })}>late pending</button>
      <button type="button" data-testid="new-move-pending" onClick={() => onStatus?.({
        type: 'pending', commandId: 'cmd-new-move', message: 'new move pending',
      })}>new move pending</button>
    </div>
  ),
}));

describe('관제 센서 신선도와 로봇 명령 결과', () => {
  beforeEach(() => {
    stomp.subscriptions.clear();
    stomp.clients = [];
    localStorage.setItem('token', 'test-token');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function monitoringProps(isLive = false, robotId = 'robot-01') {
    return {
      isLive,
      startStream: vi.fn(),
      stopStream: vi.fn(),
      selection: { missionId: 1, zoneId: 2, robotId },
      resetSelection: vi.fn(),
    };
  }

  function renderMonitoring(sensor, isLive = false, robotId = 'robot-01') {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => sensor,
    }));
    const props = monitoringProps(isLive, robotId);
    return { ...render(<Monitoring {...props} />), props };
  }

  function statusValue(label) {
    return screen.getByText(label).closest('.status_tag').querySelector('strong');
  }

  async function reportRobotReady(robotId = 'robot-01') {
    await waitFor(() => expect(
      stomp.subscriptions.has(`/topic/status/${robotId}`)
    ).toBe(true));
    act(() => stomp.subscriptions.get(`/topic/status/${robotId}`)({
      body: JSON.stringify({
        type: 'ROBOT_STATUS', robotId, status: 'ONLINE', hardwareReady: true,
      }),
    }));
  }

  it('늦게 도착한 센서도 measuredAt이 오래됐으면 제어를 차단한다', async () => {
    renderMonitoring({
      robotId: 'robot-01',
      measuredAt: Date.now() - 10_000,
      receivedAt: Date.now(),
      temperature: 23, humidity: 45, environmentMeasuredAt: Date.now() - 10_000,
    });

    await waitFor(() => expect(screen.getByText('오래된 측정')).toBeTruthy());
    expect(screen.queryByText('23.0°C')).toBeNull();
    expect(screen.getByTestId('robot-control').disabled).toBe(true);
    expect(screen.getAllByText('미수신').length).toBeGreaterThan(0);
  });

  it('STOMP 이벤트가 없는 초기 화면도 REST status snapshot으로 OFFLINE을 표시한다', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => url.includes('/status') ? {
      ok: true, status: 200,
      json: async () => ({ type: 'ROBOT_STATUS', robotId: 'robot-01',
        status: 'OFFLINE', hardwareReady: false, reason: 'MQTT_LWT' }),
    } : {
      ok: true, status: 200,
      json: async () => ({ robotId: 'robot-01', measuredAt: Date.now() - 10_000 }),
    }));
    render(<Monitoring {...monitoringProps()} />);

    await waitFor(() => expect(statusValue('모터').textContent).toBe('OFFLINE'));
    expect(screen.getByTestId('robot-control').disabled).toBe(true);
  });

  it('robot별 status 및 command-result 구독을 화면 상태로 반영한다', async () => {
    renderMonitoring({
      robotId: 'robot-01',
      measuredAt: Date.now(),
      receivedAt: Date.now(),
    });
    await waitFor(() => expect(
      stomp.subscriptions.has('/topic/status/robot-01')
    ).toBe(true));
    const statusHandler = stomp.subscriptions.get('/topic/status/robot-01');

    act(() => statusHandler({ body: JSON.stringify({
      type: 'ROBOT_STATUS', robotId: 'robot-01', status: 'ONLINE', hardwareReady: true,
    }) }));
    expect(screen.getByText('준비됨')).toBeTruthy();
    expect(screen.getByTestId('robot-control').disabled).toBe(false);

    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-1',
      status: 'FAILED', reason: 'SERVO_HW',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('SERVO_HW');
  });

  it('후속 heartbeat 명령 FAILED도 이전 성공 상태를 덮고 제어를 fail-closed한다', async () => {
    const stopListener = vi.fn();
    window.addEventListener('ares:stop-robot-control', stopListener);
    renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now() });
    await waitFor(() => expect(stomp.subscriptions.has('/topic/status/robot-01')).toBe(true));
    const statusHandler = stomp.subscriptions.get('/topic/status/robot-01');
    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-1', status: 'APPLIED',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('적용');

    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-2',
      status: 'FAILED', reason: 'SERVO_TIMEOUT',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('SERVO_TIMEOUT');
    expect(stopListener).toHaveBeenCalled();
    window.removeEventListener('ares:stop-robot-control', stopListener);
  });

  it('방향 전환으로 교체된 이전 명령은 새 명령을 정지시키거나 상태를 덮지 않는다', async () => {
    const stopListener = vi.fn();
    window.addEventListener('ares:stop-robot-control', stopListener);
    try {
      renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now() });
      await waitFor(() => expect(stomp.subscriptions.has('/topic/status/robot-01')).toBe(true));
      fireEvent.click(screen.getByTestId('new-move-pending'));
      act(() => stomp.subscriptions.get('/topic/status/robot-01')({ body: JSON.stringify({
        type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'old-direction',
        gait: 'WALK', status: 'FAILED', reason: 'SUPERSEDED',
      }) }));
      expect(stopListener).not.toHaveBeenCalled();
      expect(screen.getByRole('status').textContent).toBe('new move pending');
    } finally {
      window.removeEventListener('ares:stop-robot-control', stopListener);
    }
  });

  it('현재 대기 중인 명령이 교체되면 오류 대신 교체 완료를 안내한다', async () => {
    const stopListener = vi.fn();
    window.addEventListener('ares:stop-robot-control', stopListener);
    try {
      renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now() });
      await waitFor(() => expect(stomp.subscriptions.has('/topic/status/robot-01')).toBe(true));
      fireEvent.click(screen.getByTestId('new-move-pending'));
      act(() => stomp.subscriptions.get('/topic/status/robot-01')({ body: JSON.stringify({
        type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-new-move',
        gait: 'WALK', status: 'FAILED', reason: 'SUPERSEDED',
      }) }));
      expect(stopListener).not.toHaveBeenCalled();
      expect(screen.getByRole('status').textContent).toContain('새 명령으로 교체');
      expect(screen.getByRole('status').className).toContain('info');
    } finally {
      window.removeEventListener('ares:stop-robot-control', stopListener);
    }
  });

  it('모터 준비 실패 원인과 안전 정지 복구 안내를 표시한다', async () => {
    renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now() });
    await waitFor(() => expect(stomp.subscriptions.has('/topic/status/robot-01')).toBe(true));
    const report = (reason) => act(() => stomp.subscriptions.get('/topic/status/robot-01')({
      body: JSON.stringify({ type: 'ROBOT_STATUS', robotId: 'robot-01',
        status: 'ERROR', hardwareReady: false, reason }),
    }));
    report('Arduino 연결 대기 중');
    expect(screen.getByText('로봇 상태: Arduino 연결 대기 중')).toBeTruthy();
    expect(screen.getByTestId('robot-control').disabled).toBe(true);
    report('SAFETY_STOP_REQUIRED');
    expect(screen.getByText(/안전 정지 확인이 필요합니다.*긴급 정지를 다시 요청/)).toBeTruthy();
  });

  it('STOP 자체의 FAILED는 자동 STOP 재귀 이벤트를 만들지 않는다', async () => {
    const stopListener = vi.fn();
    window.addEventListener('ares:stop-robot-control', stopListener);
    renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now() });
    await waitFor(() => expect(stomp.subscriptions.has('/topic/status/robot-01')).toBe(true));
    const statusHandler = stomp.subscriptions.get('/topic/status/robot-01');

    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-stop-failed',
      gait: 'STOP', status: 'FAILED', reason: 'ARDUINO_NOT_READY',
    }) }));

    expect(screen.getByRole('status').textContent).toContain('ARDUINO_NOT_READY');
    expect(stopListener).not.toHaveBeenCalled();
    window.removeEventListener('ares:stop-robot-control', stopListener);
  });

  it('사람 탐지는 fresh 순서만 표시하고 30초 후 제거한다', async () => {
    vi.useFakeTimers();
    const now = Date.now();
    vi.setSystemTime(now);
    renderMonitoring({ robotId: 'robot-01', measuredAt: now, receivedAt: now });
    await act(async () => Promise.resolve());
    const alertHandler = stomp.subscriptions.get('/topic/alert/robot-01');

    act(() => alertHandler({ body: JSON.stringify({
      robotId: 'robot-01', timestamp: now - 31_000, detectionConfidence: 0.99,
    }) }));
    expect(screen.queryByText(/사람 탐지/)).toBeNull();

    act(() => alertHandler({ body: JSON.stringify({
      robotId: 'robot-01', timestamp: now, detectionConfidence: 0.91,
    }) }));
    expect(screen.getByText(/사람 탐지/)).toBeTruthy();
    act(() => alertHandler({ body: JSON.stringify({
      robotId: 'robot-01', timestamp: now - 1, detectionConfidence: 0.1,
    }) }));
    expect(screen.getByText(/91.0%/)).toBeTruthy();

    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    expect(screen.queryByText(/사람 탐지/)).toBeNull();
  });

  it('120ms 보행 전환을 기다리고 20초 안에 APPLIED가 없으면 timeout을 표시한다', async () => {
    const stopListener = vi.fn();
    window.addEventListener('ares:stop-robot-control', stopListener);
    renderMonitoring({
      robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now(),
    });
    await waitFor(() => expect(
      stomp.subscriptions.has('/topic/status/robot-01')
    ).toBe(true));
    vi.useFakeTimers();
    const statusHandler = stomp.subscriptions.get('/topic/status/robot-01');

    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-timeout',
      status: 'RECEIVED',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('수신');

    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(screen.getByRole('status').textContent).toContain('수신');

    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(screen.getByRole('status').textContent).toContain('시간 내 도착하지 않았습니다');
    expect(stopListener).toHaveBeenCalledTimes(1);
    window.removeEventListener('ares:stop-robot-control', stopListener);
  });

  it('STOP APPLIED가 STOMP와 HTTP 어느 순서로 와도 같은 commandId는 terminal에서 역행하지 않는다', async () => {
    renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now() });
    await reportRobotReady();
    const statusHandler = stomp.subscriptions.get('/topic/status/robot-01');

    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-stop-race',
      status: 'APPLIED',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('적용');
    fireEvent.click(screen.getByTestId('stop-http-success'));
    fireEvent.click(screen.getByTestId('late-pending'));
    expect(screen.getByRole('status').textContent).toContain('HTTP APPLIED');

    fireEvent.click(screen.getByTestId('stop-http-success'));
    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-stop-race',
      status: 'RECEIVED',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('HTTP APPLIED');
  });

  it('이전 command 상태가 있어도 새 이동 pending을 선점해 HTTP 전 APPLIED를 보존한다', async () => {
    renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now() });
    await reportRobotReady();
    const statusHandler = stomp.subscriptions.get('/topic/status/robot-01');
    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-old', status: 'RECEIVED',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('수신');

    fireEvent.click(screen.getByTestId('new-move-pending'));
    expect(screen.getByRole('status').textContent).toContain('new move pending');
    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-new-move', status: 'APPLIED',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('적용');

    // Resolving the HTTP request emits no second pending status. Even a delayed duplicate
    // pending for the same id cannot regress the terminal state.
    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-new-move', status: 'RECEIVED',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('적용');
  });

  it('영상 수신만으로 YOLO 추론 활성 상태라고 단정하지 않는다', async () => {
    renderMonitoring({
      robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now(),
    }, true);

    expect(screen.getByText('분석 영상 연결 중')).toBeTruthy();
    fireEvent.click(screen.getByTestId('mjpeg-frame'));
    expect(screen.getByText('Raspberry Pi 분석 영상 수신 중')).toBeTruthy();
    expect(screen.queryByText(/YOLOv8/)).toBeNull();
  });

  it('ACTIVE 자세를 표시하고 다음 payload의 누락과 FAULT를 즉시 반영한다', async () => {
    renderMonitoring({
      robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now(),
      posture: {
        roll: 1.25, pitch: -2.5, state: 'ACTIVE', sampleAgeMs: 4,
        sequence: 10, sampleRateHz: 100, consecutiveFailures: 0,
        compensationEnabled: true, compensationState: 'ACTIVE',
        compensationScale: 0.75, appliedRoll: 1.0, appliedPitch: -0.5,
      },
    });
    await waitFor(() => expect(statusValue('자세 보정').textContent).toBe('활성'));
    await reportRobotReady();
    expect(statusValue('IMU').textContent).toBe('정상');
    expect(screen.getByText('1.3°')).toBeTruthy();
    expect(screen.getByText('-2.5°')).toBeTruthy();
    expect(screen.getByText('1.0°')).toBeTruthy();
    expect(screen.getByText('-0.5°')).toBeTruthy();
    expect(screen.getByTestId('robot-control').disabled).toBe(false);

    const sensorHandler = stomp.subscriptions.get('/topic/sensors/robot-01');
    act(() => sensorHandler({ body: JSON.stringify({
      robotId: 'robot-01', timestamp: Date.now(), measuredAt: Date.now(),
    }) }));
    expect(statusValue('자세 보정').textContent).toBe('정보 없음');

    act(() => sensorHandler({ body: JSON.stringify({
      robotId: 'robot-01', timestamp: Date.now() + 1, measuredAt: Date.now(),
      posture: { roll: 0, pitch: 0, state: 'FAULT', sampleAgeMs: 0,
        sequence: 11, sampleRateHz: 100, consecutiveFailures: 3,
        compensationEnabled: true, compensationState: 'INVALID',
        compensationScale: 0, appliedRoll: 0, appliedPitch: 0 },
    }) }));
    expect(statusValue('자세 보정').textContent).toBe('오류');
    expect(statusValue('IMU').textContent).toBe('고장');
    // IMU 장애는 진단 상태이며 긴급 STOP/수동 제어 UI를 막지 않는다.
    expect(screen.getByTestId('robot-control').disabled).toBe(false);
  });

  it('일반 센서가 신선해도 IMU 샘플 시각이 오래되었으면 지연으로 표시한다', async () => {
    renderMonitoring({
      robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now(),
      posture: { roll: 0, pitch: 0, state: 'ACTIVE', sampleAgeMs: 10_000,
        sequence: 12, sampleRateHz: 100, consecutiveFailures: 0,
        compensationEnabled: true, compensationState: 'STALE',
        compensationScale: 0, appliedRoll: 0, appliedPitch: 0 },
    });

    await waitFor(() => expect(statusValue('IMU').textContent).toBe('지연'));
    await reportRobotReady();
    expect(statusValue('자세 보정').textContent).toBe('지연');
    expect(screen.getByTestId('robot-control').disabled).toBe(false);
  });

  it('로봇을 바꾸면 이전 로봇의 ACTIVE 자세를 즉시 제거한다', async () => {
    const view = renderMonitoring({
      robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now(),
      posture: { roll: 1, pitch: 2, state: 'ACTIVE', sampleAgeMs: 0,
        sequence: 1, sampleRateHz: 100, consecutiveFailures: 0,
        compensationEnabled: true, compensationState: 'ACTIVE',
        compensationScale: 1, appliedRoll: 1, appliedPitch: 1 },
    });
    await waitFor(() => expect(statusValue('자세 보정').textContent).toBe('활성'));

    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ robotId: 'robot-02', measuredAt: Date.now() }),
    });
    view.rerender(<Monitoring {...monitoringProps(false, 'robot-02')} />);

    await waitFor(() => expect(statusValue('자세 보정').textContent).toBe('정보 없음'));
  });

  it('역순 센서와 로봇 변경 시 이전 로봇 상태를 재사용하지 않는다', async () => {
    const initialMeasuredAt = Date.now();
    const view = renderMonitoring({
      robotId: 'robot-01', measuredAt: initialMeasuredAt,
      temperature: 31, humidity: 45, environmentMeasuredAt: initialMeasuredAt, receivedAt: initialMeasuredAt,
    });
    await waitFor(() => expect(screen.getByText('31.0°C')).toBeTruthy());
    const sensorHandler = stomp.subscriptions.get('/topic/sensors/robot-01');
    const statusHandler = stomp.subscriptions.get('/topic/status/robot-01');
    act(() => statusHandler({ body: JSON.stringify({
      type: 'ROBOT_STATUS', robotId: 'robot-01', status: 'ONLINE', hardwareReady: true,
    }) }));
    expect(screen.getByText('준비됨')).toBeTruthy();

    act(() => sensorHandler({ body: JSON.stringify({
      robotId: 'robot-01', measuredAt: initialMeasuredAt - 1, temperature: 99,
    }) }));
    expect(screen.getByText('31.0°C')).toBeTruthy();
    expect(screen.queryByText('99.0°C')).toBeNull();

    fetch.mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({ robotId: 'robot-02', measuredAt: Date.now() + 1 }),
    });
    view.rerender(<Monitoring {...monitoringProps(false, 'robot-02')} />);
    await waitFor(() => expect(screen.queryByText('준비됨')).toBeNull());
    expect(statusValue('모터').textContent).toBe('정보 없음');
  });

  it('신선한 위치를 관제 시작점 기준 경로로 누적하고 zone 변경 즉시 화면 경로를 비운다', async () => {
    const now = Date.now();
    const view = renderMonitoring({
      robotId: 'robot-01', measuredAt: now, receivedAt: now,
      position: { posX: 4, posY: -2, heading: 0 },
    });
    await waitFor(() => expect(screen.getAllByText('0.00 m')).toHaveLength(2));

    const sensorHandler = stomp.subscriptions.get('/topic/sensors/robot-01');
    act(() => sensorHandler({ body: JSON.stringify({
      robotId: 'robot-01', measuredAt: now + 1,
      position: { posX: 4.1, posY: -1.9, heading: 90 },
    }) }));
    await waitFor(() => expect(screen.getAllByText('0.10 m')).toHaveLength(2));

    view.rerender(<Monitoring
      {...monitoringProps()}
      selection={{ missionId: 1, zoneId: 3, robotId: 'robot-01' }}
    />);
    expect(screen.getByText('신선한 위치 데이터를 기다리는 중입니다.')).toBeTruthy();
    expect(screen.queryByTestId('dead-reckoning-current')).toBeNull();
  });

  it('robot 전환 후 늦게 끝난 이전 REST sensor 응답을 무시한다', async () => {
    let resolveOldSensor;
    vi.stubGlobal('fetch', vi.fn((url) => {
      const requestUrl = String(url);
      if (requestUrl.includes('/robots/')) {
        const robotId = requestUrl.includes('robot-02') ? 'robot-02' : 'robot-01';
        return Promise.resolve({
          ok: true, status: 200,
          json: async () => ({ type: 'ROBOT_STATUS', robotId,
            status: 'ONLINE', hardwareReady: true }),
        });
      }
      if (requestUrl.includes('/latest/robot-01')) {
        return new Promise((resolve) => { resolveOldSensor = resolve; });
      }
      return Promise.resolve({
        ok: true, status: 200,
        json: async () => ({ robotId: 'robot-02', measuredAt: Date.now(),
          temperature: 22, humidity: 45, environmentMeasuredAt: Date.now(), position: { posX: 8, posY: 8, heading: 0 } }),
      });
    }));

    const view = render(<Monitoring {...monitoringProps(false, 'robot-01')} />);
    await waitFor(() => expect(resolveOldSensor).toBeTypeOf('function'));
    view.rerender(<Monitoring {...monitoringProps(false, 'robot-02')} />);
    await waitFor(() => expect(screen.getByText('22.0°C')).toBeTruthy());

    await act(async () => resolveOldSensor({
      ok: true, status: 200,
      json: async () => ({ robotId: 'robot-01', measuredAt: Date.now() + 1,
        temperature: 99, position: { posX: 99, posY: 99, heading: 0 } }),
    }));
    expect(screen.queryByText('99.0°C')).toBeNull();
    expect(screen.getByText('22.0°C')).toBeTruthy();
  });

  it('robot 전환 후 늦게 끝난 이전 REST status 응답을 무시한다', async () => {
    let resolveOldStatus;
    vi.stubGlobal('fetch', vi.fn((url) => {
      const requestUrl = String(url);
      if (requestUrl.includes('/robots/robot-01/status')) {
        return new Promise((resolve) => { resolveOldStatus = resolve; });
      }
      if (requestUrl.includes('/robots/robot-02/status')) {
        return Promise.resolve({
          ok: true, status: 200,
          json: async () => ({ type: 'ROBOT_STATUS', robotId: 'robot-02',
            status: 'ONLINE', hardwareReady: true }),
        });
      }
      const robotId = requestUrl.includes('robot-02') ? 'robot-02' : 'robot-01';
      return Promise.resolve({
        ok: true, status: 200,
        json: async () => ({ robotId, measuredAt: Date.now() }),
      });
    }));

    const view = render(<Monitoring {...monitoringProps(false, 'robot-01')} />);
    await waitFor(() => expect(resolveOldStatus).toBeTypeOf('function'));
    view.rerender(<Monitoring {...monitoringProps(false, 'robot-02')} />);
    await waitFor(() => expect(statusValue('모터').textContent).toBe('준비됨'));

    await act(async () => resolveOldStatus({
      ok: true, status: 200,
      json: async () => ({ type: 'ROBOT_STATUS', robotId: 'robot-01',
        status: 'ERROR', hardwareReady: false, reason: 'LATE_OLD_RESPONSE' }),
    }));
    expect(statusValue('모터').textContent).toBe('준비됨');
    expect(screen.queryByText('ERROR')).toBeNull();
  });

  it('IMU가 ACTIVE여도 Pi 자세 보정이 비활성이면 꺼짐으로 표시한다', async () => {
    renderMonitoring({
      robotId: 'robot-01', measuredAt: Date.now(), receivedAt: Date.now(),
      posture: { roll: 0.5, pitch: -0.5, state: 'ACTIVE', sampleAgeMs: 0,
        sequence: 3, sampleRateHz: 100, consecutiveFailures: 0,
        compensationEnabled: false, compensationState: 'DISABLED',
        compensationScale: 0, appliedRoll: 0, appliedPitch: 0 },
    });

    await waitFor(() => expect(statusValue('IMU').textContent).toBe('정상'));
    await reportRobotReady();
    expect(statusValue('자세 보정').textContent).toBe('꺼짐');
    expect(screen.getByTestId('robot-control').disabled).toBe(false);
  });
  it('전체화면 진입과 해제 시 조종기를 다시 만들지 않고 영상 위에 표시한다', async () => {
    renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now() }, true);
    const controller = screen.getByTestId('robot-control');
    fireEvent.click(screen.getByRole('button', { name: '영상 전체화면' }));
    expect(controller.closest('.fullscreen_control')).toBeTruthy();
    expect(screen.getAllByTestId('robot-control')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('stop-http-success'));
    expect(screen.getByText('HTTP APPLIED').closest('.fullscreen_control')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('robot-control')).toBe(controller);
    expect(controller.closest('.fullscreen_control')).toBeNull();
    await act(async () => Promise.resolve());
  });

  it('다른 로봇으로 전환하면 이전 카메라의 연결 상태를 표시하지 않는다', async () => {
    const view = renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now() }, true);
    fireEvent.click(screen.getByTestId('mjpeg-frame'));
    expect(statusValue('카메라').textContent).toBe('연결됨');
    view.rerender(<Monitoring {...monitoringProps(true, 'robot-02')} />);
    expect(statusValue('카메라').textContent).toBe('미연결');
    await act(async () => Promise.resolve());
  });

  it.each([
    [null, 40, 50, '측정 시각 미확인'],
    [-6000, 40, 50, '오래된 측정'],
    [0, null, null, '측정값 없음'],
    [0, 40, 50, '최근 측정'],
  ])('온습도 물리 읽기 시각과 결측을 별도 표시한다 (%s)', async (offset, temperature, humidity, label) => {
    renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now(), temperature, humidity,
      environmentMeasuredAt: offset === null ? null : Date.now() + offset,
      gas: { level: 1023, unit: 'adc' } });
    await waitFor(() => expect(screen.getByText(label)).toBeTruthy());
    expect(screen.getByText('보정 전 ADC · 측정 범위 끝값')).toBeTruthy();
    expect(Boolean(screen.queryByText('40.0°C'))).toBe(label === '최근 측정');
  });

  it('새 프레임 없이 5초가 지나면 온습도 수치를 현재값으로 표시하지 않는다', async () => {
    renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now(), temperature: 40, humidity: 50,
      environmentMeasuredAt: Date.now() });
    await waitFor(() => expect(screen.getByText('40.0°C')).toBeTruthy());
    vi.useFakeTimers();
    await act(async () => vi.advanceTimersByTimeAsync(6100));
    // Trigger a render using the live UI clock's next real update is unnecessary:
    // an unrelated control status also must recompute freshness from current time.
    fireEvent.click(screen.getByTestId('late-pending'));
    expect(screen.getByText('오래된 측정')).toBeTruthy();
    expect(screen.queryByText('40.0°C')).toBeNull();
  });

  it('긴급 정지 HTTP 대기는 다른 STOMP 결과나 이동 watchdog으로 덮어쓰지 않는다', async () => {
    renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now() });
    await reportRobotReady();
    vi.useFakeTimers();
    const safetyStop = vi.fn();
    window.addEventListener('ares:stop-robot-control', safetyStop);
    fireEvent.click(screen.getByTestId('stop-http-pending'));
    act(() => stomp.subscriptions.get('/topic/status/robot-01')({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'old-move', status: 'FAILED', gait: 'WALK',
    }) }));
    await act(async () => vi.advanceTimersByTimeAsync(21000));
    expect(screen.getByText('착지·정렬 중…')).toBeTruthy();
    expect(safetyStop).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('stop-http-success'));
    expect(screen.getByText('HTTP APPLIED')).toBeTruthy();
    window.removeEventListener('ares:stop-robot-control', safetyStop);
  });

  it('로봇 전환 뒤 이전 연결의 close/error/connect 및 구독 콜백을 무시한다', async () => {
    const view = renderMonitoring({ robotId: 'robot-01', measuredAt: Date.now() });
    await reportRobotReady();
    const oldClient = stomp.clients[0];
    const oldStatus = stomp.subscriptions.get('/topic/status/robot-01');
    const oldSensor = stomp.subscriptions.get('/topic/sensors/robot-01');
    const oldAlert = stomp.subscriptions.get('/topic/alert/robot-01');
    globalThis.fetch.mockResolvedValue({ ok: true, status: 200,
      json: async () => ({ robotId: 'robot-02', measuredAt: Date.now() }) });
    view.rerender(<Monitoring {...monitoringProps(false, 'robot-02')} />);
    await reportRobotReady('robot-02');
    await waitFor(() => expect(screen.getByTestId('robot-control').disabled).toBe(false));
    const safetyStop = vi.fn();
    window.addEventListener('ares:stop-robot-control', safetyStop);
    try {
      act(() => {
        oldClient.config.onWebSocketClose();
        oldClient.config.onWebSocketError(new Error('late'));
        oldClient.config.onStompError({ headers: { message: 'late' }, body: '' });
        oldClient.config.onConnect();
        oldStatus({ body: JSON.stringify({ robotId: 'robot-01', type: 'COMMAND_RESULT', status: 'FAILED' }) });
        oldSensor({ body: 'broken json' });
        oldAlert({ body: JSON.stringify({ robotId: 'robot-01', timestamp: Date.now(), detectionConfidence: 0.91 }) });
      });
      expect(safetyStop).not.toHaveBeenCalled();
      expect(screen.getByTestId('robot-control').disabled).toBe(false);
      expect(screen.queryByText(/사람 탐지.*91/)).toBeNull();
    } finally {
      window.removeEventListener('ares:stop-robot-control', safetyStop);
    }
  });

  it.each([99, null])('다른 미션 또는 미배정 센서(%s)는 조종 준비 상태에 사용하지 않는다', async (missionId) => {
    renderMonitoring({ robotId: 'robot-01', missionId, measuredAt: Date.now(),
      temperature: 99, humidity: 45, environmentMeasuredAt: Date.now() });
    await reportRobotReady();
    expect(screen.getByTestId('robot-control').disabled).toBe(true);
    expect(screen.queryByText('99.0°C')).toBeNull();
  });

  it.each([99, null])('다른 미션 또는 미배정 탐지(%s)는 현재 미션에 표시하지 않는다', async (missionId) => {
    renderMonitoring({ robotId: 'robot-01', missionId: 1, measuredAt: Date.now() });
    await reportRobotReady();
    act(() => stomp.subscriptions.get('/topic/alert/robot-01')({ body: JSON.stringify({
      robotId: 'robot-01', missionId, timestamp: Date.now(), detectionConfidence: 0.91,
    }) }));
    expect(screen.queryByText(/91/)).toBeNull();
  });

});
