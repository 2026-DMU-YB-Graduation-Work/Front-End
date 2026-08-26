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
});
