import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Monitoring from './Monitoring';

const stomp = vi.hoisted(() => ({ subscriptions: new Map() }));

vi.mock('sockjs-client', () => ({ default: vi.fn() }));
vi.mock('@stomp/stompjs', () => ({
  Client: class {
    constructor(config) {
      this.config = config;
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
vi.mock('../components/AuthenticatedMjpeg', () => ({ default: () => null }));
vi.mock('../components/RobotController', () => ({
  default: ({ disabled }) => (
    <button type="button" data-testid="robot-control" disabled={disabled}>control</button>
  ),
}));

describe('관제 센서 신선도와 로봇 명령 결과', () => {
  beforeEach(() => {
    stomp.subscriptions.clear();
    localStorage.setItem('token', 'test-token');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function renderMonitoring(sensor) {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => sensor,
    }));
    return render(<Monitoring
      isLive={false}
      startStream={vi.fn()}
      stopStream={vi.fn()}
      selection={{ missionId: 1, zoneId: 2, robotId: 'robot-01' }}
      resetSelection={vi.fn()}
    />);
  }

  it('늦게 도착한 센서도 measuredAt이 오래됐으면 제어를 차단한다', async () => {
    renderMonitoring({
      robotId: 'robot-01',
      measuredAt: Date.now() - 10_000,
      receivedAt: Date.now(),
      temperature: 23,
    });

    await waitFor(() => expect(screen.getByText('23.0°C')).toBeTruthy());
    expect(screen.getByTestId('robot-control').disabled).toBe(true);
    expect(screen.getAllByText('미수신').length).toBeGreaterThan(0);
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

    act(() => statusHandler({ body: JSON.stringify({
      type: 'COMMAND_RESULT', robotId: 'robot-01', commandId: 'cmd-1',
      status: 'FAILED', reason: 'SERVO_HW',
    }) }));
    expect(screen.getByRole('status').textContent).toContain('SERVO_HW');
  });

  it('120ms 보행 전환을 기다리고 20초 안에 APPLIED가 없으면 timeout을 표시한다', async () => {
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
  });
});
