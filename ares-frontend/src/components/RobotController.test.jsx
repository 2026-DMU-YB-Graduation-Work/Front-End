import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import RobotController from './RobotController';

vi.mock('axios', () => ({ default: { post: vi.fn() } }));

describe('로봇 조종 사용자 입력 안전성', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'test-token');
    axios.post.mockReset();
    axios.post.mockResolvedValue({ data: { sent: true } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Ctrl/Cmd/Alt 조합 단축키로 이동하지 않는다', () => {
    render(<RobotController robotId="robot-01" />);
    fireEvent.keyDown(window, { key: 'w', ctrlKey: true });
    fireEvent.keyDown(window, { key: 's', metaKey: true });
    fireEvent.keyDown(window, { key: 'a', altKey: true });
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('키 자동 반복으로 같은 이동 명령을 중복 전송하지 않는다', () => {
    render(<RobotController robotId="robot-01" />);
    fireEvent.keyDown(window, { key: 'w' });
    fireEvent.keyDown(window, { key: 'w', repeat: true });

    const movementCalls = axios.post.mock.calls.filter((call) => call[1]?.gait === 'WALK');
    expect(movementCalls).toHaveLength(1);
    fireEvent.keyUp(window, { key: 'w' });
  });

  it.each([
    ['w', '전진', 'WALK'], ['s', '후진', 'BACKWARD'],
    ['a', '좌회전', 'TURN_LEFT'], ['d', '우회전', 'TURN_RIGHT'],
    ['q', '좌측 평행이동', 'MOVE_VECTOR:0.000,-1.000'],
    ['e', '우측 평행이동', 'MOVE_VECTOR:0.000,1.000'],
  ])('%s 키와 %s 버튼은 동일한 카메라 기준 명령을 전송한다', (key, label, expected) => {
    render(<RobotController robotId="robot-01" />);
    fireEvent.keyDown(window, { key });
    expect(axios.post.mock.calls.at(-1)[1].gait).toBe(expected);
    fireEvent.keyUp(window, { key });
    expect(axios.post.mock.calls.at(-1)[1].gait).toBe('STOP');
    const button = screen.getByRole('button', { name: label });
    fireEvent.pointerDown(button, { pointerId: 1 });
    expect(axios.post.mock.calls.at(-1)[1].gait).toBe(expected);
    fireEvent.pointerUp(button, { pointerId: 1 });
    expect(axios.post.mock.calls.at(-1)[1].gait).toBe('STOP');
  });

  it.each([
    ['w', 'q', 'MOVE_VECTOR:-0.707,-0.707', 'MOVE_VECTOR:0.000,-1.000'],
    ['w', 'e', 'MOVE_VECTOR:-0.707,0.707', 'MOVE_VECTOR:0.000,1.000'],
    ['s', 'q', 'MOVE_VECTOR:0.707,-0.707', 'MOVE_VECTOR:0.000,-1.000'],
    ['s', 'e', 'MOVE_VECTOR:0.707,0.707', 'MOVE_VECTOR:0.000,1.000'],
  ])('%s+%s 대각선은 카메라 기준 전후·좌우 부호를 유지한다', (longitudinal, lateral, diagonal, strafe) => {
    render(<RobotController robotId="robot-01" />);
    fireEvent.keyDown(window, { key: longitudinal });
    fireEvent.keyDown(window, { key: lateral });
    expect(axios.post.mock.calls.at(-1)[1].gait).toBe(diagonal);
    fireEvent.keyUp(window, { key: longitudinal });
    expect(axios.post.mock.calls.at(-1)[1].gait).toBe(strafe);
    fireEvent.keyUp(window, { key: lateral });
    expect(axios.post.mock.calls.at(-1)[1].gait).toBe('STOP');
  });

  it.each([['w', 's'], ['q', 'e'], ['a', 'd']])(
    '반대 방향 %s+%s를 함께 누르면 정지하고 하나를 떼면 남은 방향으로 움직인다',
    (first, opposite) => {
      render(<RobotController robotId="robot-01" />);
      fireEvent.keyDown(window, { key: first });
      const initialGait = axios.post.mock.calls.at(-1)[1].gait;
      fireEvent.keyDown(window, { key: opposite });
      expect(axios.post.mock.calls.at(-1)[1].gait).toBe('STOP');
      fireEvent.keyUp(window, { key: opposite });
      expect(axios.post.mock.calls.at(-1)[1].gait).toBe(initialGait);
      fireEvent.keyUp(window, { key: first });
    }
  );

  it.each(['ctrlKey', 'metaKey', 'altKey'])(
    '이동 중 %s가 눌려도 이동키를 떼면 heartbeat를 중단한다', async (modifier) => {
      vi.useFakeTimers();
      render(<RobotController robotId="robot-01" />);
      fireEvent.keyDown(window, { key: 'w' });
      fireEvent.keyUp(window, { key: 'w', [modifier]: true });
      expect(axios.post.mock.calls.at(-1)[1].gait).toBe('STOP');
      const count = axios.post.mock.calls.length;
      await act(async () => vi.advanceTimersByTimeAsync(1100));
      expect(axios.post).toHaveBeenCalledTimes(count);
    }
  );

  it('조종에 쓰지 않은 키를 떼어도 포인터 이동을 중단하지 않는다', () => {
    render(<RobotController robotId="robot-01" />);
    fireEvent.pointerDown(screen.getByRole('button', { name: '전진' }), { pointerId: 1 });
    fireEvent.keyUp(window, { key: 'w' });
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.calls[0][1].gait).toBe('WALK');
  });

  it('센서 연결이 끊기면 이동 입력을 차단하지만 긴급 정지는 제공한다', async () => {
    render(<RobotController robotId="robot-01" disabled />);
    fireEvent.keyDown(window, { key: 'w' });
    expect(axios.post).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '전진' }).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: '긴급 정지' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/command/stop'), {}, expect.any(Object)
    ));
  });

  it('긴급 STOP HTTP 200은 이미 APPLIED이므로 success를 보고한다', async () => {
    const onStatus = vi.fn();
    axios.post.mockResolvedValueOnce({ data: {
      sent: true, result: 'APPLIED', commandId: 'stop-exact-id',
    } });
    render(<RobotController robotId="robot-01" onStatus={onStatus} />);

    fireEvent.click(screen.getByRole('button', { name: '긴급 정지' }));

    await waitFor(() => expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({
      type: 'success', commandId: 'stop-exact-id', message: expect.stringContaining('적용'),
    })));
    expect(onStatus).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'pending' }));
  });

  it('이동 요청 전에 exact commandId pending을 등록하고 HTTP 완료 뒤 다시 쓰지 않는다', async () => {
    const onStatus = vi.fn();
    let resolveRequest;
    axios.post.mockReturnValueOnce(new Promise((resolve) => {
      resolveRequest = resolve;
    }));
    render(<RobotController robotId="robot-01" onStatus={onStatus} />);

    fireEvent.keyDown(window, { key: 'w' });

    expect(onStatus).toHaveBeenCalledTimes(1);
    const pending = onStatus.mock.calls[0][0];
    expect(pending).toEqual(expect.objectContaining({ type: 'pending' }));
    const request = axios.post.mock.calls[0][1];
    expect(pending.commandId).toBe(request.commandId);

    await act(async () => resolveRequest({ data: {
      sent: true, commandId: request.commandId,
    } }));
    expect(onStatus).toHaveBeenCalledTimes(1);
    fireEvent.keyUp(window, { key: 'w' });
  });

  it('이전 heartbeat 실패가 늦게 와도 최신 같은 방향 제어를 취소하지 않는다', async () => {
    vi.useFakeTimers();
    const requests = [];
    axios.post.mockImplementation((url, body) => {
      if (body?.gait === 'WALK') {
        return new Promise((resolve, reject) => requests.push({ resolve, reject }));
      }
      return Promise.resolve({ data: { sent: true } });
    });
    const onStatus = vi.fn();
    render(<RobotController robotId="robot-01" onStatus={onStatus} />);

    fireEvent.keyDown(window, { key: 'w' });
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(requests).toHaveLength(2);

    await act(async () => requests[1].resolve({ data: { sent: true } }));
    await act(async () => requests[0].reject({ response: { status: 503 } }));

    const stopBeforeRelease = axios.post.mock.calls.filter(
      (call) => call[1]?.gait === 'STOP'
    );
    expect(stopBeforeRelease).toHaveLength(0);
    expect(onStatus).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'error' }));

    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(requests).toHaveLength(3);
    fireEvent.keyUp(window, { key: 'w' });
    vi.useRealTimers();
  });

  it('부모 onStatus 함수가 바뀌어도 활성 이동 effect를 정리하지 않는다', async () => {
    const firstStatus = vi.fn();
    const { rerender } = render(
      <RobotController robotId="robot-01" onStatus={firstStatus} />
    );
    fireEvent.keyDown(window, { key: 'w' });
    await waitFor(() => expect(
      axios.post.mock.calls.some((call) => call[1]?.gait === 'WALK')
    ).toBe(true));

    rerender(<RobotController robotId="robot-01" onStatus={vi.fn()} />);

    expect(axios.post.mock.calls.some((call) => call[1]?.gait === 'STOP')).toBe(false);
    fireEvent.keyUp(window, { key: 'w' });
  });

  it('안전 정지 이벤트는 활성 입력이 없어도 fresh STOP을 전송한다', async () => {
    render(<RobotController robotId="robot-01" />);

    window.dispatchEvent(new Event('ares:stop-robot-control'));

    await waitFor(() => expect(
      axios.post.mock.calls.some((call) => call[1]?.gait === 'STOP')
    ).toBe(true));
  });

  it('모바일 멀티터치에서 한 손가락을 떼어도 남은 방향을 유지한다', async () => {
    render(<RobotController robotId="robot-01" />);
    const forward = screen.getByRole('button', { name: '전진' });
    const left = screen.getByRole('button', { name: '좌회전' });

    fireEvent.pointerDown(forward, { pointerId: 1 });
    fireEvent.pointerDown(left, { pointerId: 2 });
    fireEvent.pointerUp(forward, { pointerId: 1 });

    const gaits = axios.post.mock.calls.map((call) => call[1]?.gait).filter(Boolean);
    expect(gaits[0]).toBe('WALK');
    expect(gaits.at(-1)).toBe('TURN_LEFT');
    expect(gaits).not.toContain('STOP');
  });

  it('네트워크 명령 실패를 화면 상태 콜백으로 전달한다', async () => {
    const onStatus = vi.fn();
    axios.post.mockRejectedValueOnce({ response: { status: 503 } });
    render(<RobotController robotId="robot-01" onStatus={onStatus} />);
    fireEvent.keyDown(window, { key: 'w' });

    await waitFor(() => expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({
      type: 'error',
      message: expect.stringContaining('MQTT')
    })));
    await waitFor(() => expect(
      axios.post.mock.calls.some((call) => call[1]?.gait === 'STOP')
    ).toBe(true));
  });

  it.each([
    [504, { result: 'TIMEOUT' }, '응답이 도착하지 않아'],
    [503, { result: 'FAILED' }, '적용하지 못해'],
    [409, { error: 'Robot is not recently ready or is safety-locked' }, '모터 준비'],
    [409, { error: 'Safety STOP is pending or must be retried; only STOP is allowed' }, '긴급 정지를 다시'],
  ])('제어 오류 %s의 실제 원인을 안내한다', async (status, data, message) => {
    const onStatus = vi.fn();
    axios.post.mockRejectedValueOnce({ response: { status, data } });
    render(<RobotController robotId="robot-01" onStatus={onStatus} />);
    fireEvent.click(screen.getByRole('button', { name: '긴급 정지' }));
    await waitFor(() => expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({
      type: 'error', message: expect.stringContaining(message),
    })));
  });

  it('로봇 식별자를 URL 경로에 안전하게 인코딩한다', async () => {
    render(<RobotController robotId="robot/field #1" />);
    fireEvent.click(screen.getByRole('button', { name: '긴급 정지' }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/robots/robot%2Ffield%20%231/command/stop'),
      {},
      expect.any(Object)
    ));
  });

  it('키를 누르는 동안 500ms heartbeat를 보내고 keyup에서 STOP한다', async () => {
    vi.useFakeTimers();
    render(<RobotController robotId="robot-01" />);

    fireEvent.keyDown(window, { key: 'w' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });
    fireEvent.keyUp(window, { key: 'w' });
    await act(async () => Promise.resolve());

    const gaits = axios.post.mock.calls.map((call) => call[1]?.gait).filter(Boolean);
    expect(gaits.filter((gait) => gait === 'WALK').length).toBeGreaterThanOrEqual(3);
    expect(gaits.at(-1)).toBe('STOP');
  });

  it('창 포커스를 잃으면 활성 heartbeat를 멈추고 STOP한다', async () => {
    vi.useFakeTimers();
    render(<RobotController robotId="robot-01" />);
    fireEvent.keyDown(window, { key: 'd' });

    fireEvent.blur(window);
    await act(async () => Promise.resolve());
    const callsAfterBlur = axios.post.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200);
    });

    const gaits = axios.post.mock.calls.map((call) => call[1]?.gait).filter(Boolean);
    expect(gaits.at(-1)).toBe('STOP');
    expect(axios.post.mock.calls).toHaveLength(callsAfterBlur);
  });

  it('페이지가 숨겨지면 STOP하고 다시 보여도 입력 없이 재개하지 않는다', async () => {
    vi.useFakeTimers();
    render(<RobotController robotId="robot-01" />);
    fireEvent.keyDown(window, { key: 'w' });
    const hidden = vi.spyOn(document, 'hidden', 'get');
    try {
      hidden.mockReturnValue(true);
      fireEvent(document, new Event('visibilitychange'));
      expect(axios.post.mock.calls.at(-1)[1].gait).toBe('STOP');
      const count = axios.post.mock.calls.length;
      hidden.mockReturnValue(false);
      fireEvent(document, new Event('visibilitychange'));
      await act(async () => vi.advanceTimersByTimeAsync(1100));
      expect(axios.post).toHaveBeenCalledTimes(count);
    } finally {
      hidden.mockRestore();
    }
  });

  it('조종 중 컴포넌트가 해제되면 기존 토큰으로 STOP한다', async () => {
    const { unmount } = render(<RobotController robotId="robot-01" />);
    fireEvent.keyDown(window, { key: 'a' });

    unmount();
    await act(async () => Promise.resolve());

    expect(axios.post).toHaveBeenLastCalledWith(
      expect.stringContaining('/command/move'),
      expect.objectContaining({ gait: 'STOP' }),
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-token' }
      })
    );
  });
  it('긴급 정지 대기 중 반복 클릭, WASD, safety 이벤트로 추가 명령을 보내지 않는다', async () => {
    vi.useFakeTimers();
    let resolveStop;
    const onStatus = vi.fn();
    axios.post.mockReturnValueOnce(new Promise(resolve => { resolveStop = resolve; }));
    const view = render(<RobotController robotId="robot-01" onStatus={onStatus} />);
    fireEvent.click(screen.getByRole('button', { name: '긴급 정지' }));
    expect(onStatus).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'stopping', emergencyStop: true }));
    expect(screen.getByRole('button', { name: '착지·정렬 중…' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '착지·정렬 중…' }));
    fireEvent.keyDown(window, { key: 'w' });
    fireEvent.pointerDown(screen.getByRole('button', { name: '전진' }), { pointerId: 2 });
    act(() => window.dispatchEvent(new Event('ares:stop-robot-control')));
    fireEvent.blur(window);
    view.rerender(<RobotController robotId="robot-01" disabled onStatus={onStatus} />);
    await act(async () => vi.advanceTimersByTimeAsync(21000));
    expect(axios.post).toHaveBeenCalledTimes(1);
    await act(async () => resolveStop({ data: { commandId: 'confirmed-stop', result: 'APPLIED' } }));
    view.rerender(<RobotController robotId="robot-01" onStatus={onStatus} />);
    fireEvent.keyDown(window, { key: 'w', repeat: true });
    await act(async () => vi.advanceTimersByTimeAsync(600));
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '전진' }).disabled).toBe(false);
  });

  it('긴급 정지 실패 후 이동을 잠그고 명시적 정지 재시도 성공으로만 해제한다', async () => {
    axios.post.mockRejectedValueOnce(new Error('timeout'));
    render(<RobotController robotId="robot-01" />);
    fireEvent.click(screen.getByRole('button', { name: '긴급 정지' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '긴급 정지 재시도' })).toBeTruthy());
    fireEvent.keyDown(window, { key: 'w' });
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '전진' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '긴급 정지 재시도' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '전진' }).disabled).toBe(false));
    expect(axios.post).toHaveBeenCalledTimes(2);
  });

  it.each([true, false])('로봇 변경 또는 unmount 후 이전 STOP 응답은 현재 상태를 바꾸지 않는다 (%s)', async (changeRobot) => {
    let resolveOld, resolveNew;
    const onStatus = vi.fn();
    axios.post.mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve; }));
    const view = render(<RobotController robotId="robot-01" onStatus={onStatus} />);
    fireEvent.click(screen.getByRole('button', { name: '긴급 정지' }));
    if (changeRobot) {
      view.rerender(<RobotController robotId="robot-02" onStatus={onStatus} />);
      axios.post.mockReturnValueOnce(new Promise(resolve => { resolveNew = resolve; }));
      fireEvent.click(screen.getByRole('button', { name: '긴급 정지' }));
    } else view.unmount();
    onStatus.mockClear();
    await act(async () => resolveOld({ data: { commandId: 'old-stop' } }));
    expect(onStatus).not.toHaveBeenCalled();
    if (changeRobot) {
      expect(screen.getByRole('button', { name: '전진' }).disabled).toBe(true);
      await act(async () => resolveNew({ data: { commandId: 'new-stop' } }));
      expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({ type: 'success', commandId: 'new-stop' }));
    }
  });

});
