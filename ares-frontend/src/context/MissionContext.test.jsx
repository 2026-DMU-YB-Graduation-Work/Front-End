import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { MissionProvider, useMissions } from './MissionContext';
import SyncStatusBanner from '../components/SyncStatusBanner';

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

describe('관리 화면 서버 상태 동기화', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.setItem('token', 'test-token');
    axios.get.mockReset();
    axios.get.mockResolvedValue({ data: [] });
  });

  afterEach(() => vi.useRealTimers());

  it('로그인 상태에서 미션과 로봇 목록을 5초마다 다시 조회한다', () => {
    render(<MissionProvider authKey="test-token"><div>child</div></MissionProvider>);
    expect(axios.get).toHaveBeenCalledTimes(2);

    act(() => vi.advanceTimersByTime(5000));
    expect(axios.get).toHaveBeenCalledTimes(4);
  });

  it('동기화 실패를 사용자에게 전역 경고로 표시한다', async () => {
    vi.useRealTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    axios.get.mockRejectedValue(new Error('network offline'));
    render(
      <MissionProvider authKey="test-token">
        <SyncStatusBanner />
      </MissionProvider>
    );

    await waitFor(() => expect(screen.getByRole('alert').textContent)
      .toContain('최신 상태가 아닐 수 있습니다'));
  });
});

function Snapshot() {
  const state = useMissions();
  return <><div data-testid="snapshot">{JSON.stringify({ missions: state.missions, robots: state.availableRobots })}</div>
    <button onClick={() => state.addMission({ name: 'created' })}>create</button></>;
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

describe('비동기 목록 응답 순서와 인증 수명', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    axios.get.mockReset();
    localStorage.setItem('token', 'test-token');
  });
  afterEach(() => vi.useRealTimers());

  it('새 폴링 응답 이후 도착한 이전 목록과 오류를 무시한다', async () => {
    const oldMissions = deferred();
    const oldRobots = deferred();
    axios.get.mockReturnValueOnce(oldMissions.promise).mockReturnValueOnce(oldRobots.promise)
      .mockResolvedValueOnce({ data: [{ id: 'new-mission' }] })
      .mockResolvedValueOnce({ data: [{ id: 'new-robot' }] });
    render(<MissionProvider authKey="test-token"><Snapshot /><SyncStatusBanner /></MissionProvider>);
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    await act(async () => {
      oldMissions.resolve({ data: [{ id: 'old-mission' }] });
      oldRobots.reject(new Error('old failure'));
    });
    expect(screen.getByTestId('snapshot').textContent).toContain('new-mission');
    expect(screen.getByTestId('snapshot').textContent).toContain('new-robot');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('로그아웃 뒤 늦은 응답으로 이전 사용자 데이터가 복구되지 않는다', async () => {
    const pending = deferred();
    axios.get.mockReturnValue(pending.promise);
    const view = render(<MissionProvider authKey="test-token"><Snapshot /></MissionProvider>);
    view.rerender(<MissionProvider authKey=""><Snapshot /></MissionProvider>);
    await act(async () => pending.resolve({ data: [{ id: 'private' }] }));
    expect(screen.getByTestId('snapshot').textContent).toBe('{"missions":[],"robots":[]}');
  });

  it('미션 등록 전 요청한 목록이 등록 결과를 덮어쓰지 않는다', async () => {
    const pending = deferred();
    axios.get.mockReturnValueOnce(pending.promise).mockResolvedValue({ data: [] });
    axios.post.mockResolvedValue({ data: { id: 'created' } });
    render(<MissionProvider authKey="test-token"><Snapshot /></MissionProvider>);
    await act(async () => screen.getByText('create').click());
    await act(async () => pending.resolve({ data: [] }));
    expect(screen.getByTestId('snapshot').textContent).toContain('created');
  });
  it('모든 응답이 폴링 주기보다 느린 6초여도 완료한 목록을 계속 반영한다', async () => {
    let missionRead = 0;
    let robotRead = 0;
    axios.get.mockImplementation(url => {
      const id = url.endsWith('/missions') ? `mission-${++missionRead}` : `robot-${++robotRead}`;
      return new Promise(resolve => setTimeout(() => resolve({ data: [{ id }] }), 6000));
    });
    render(<MissionProvider authKey="test-token"><Snapshot /></MissionProvider>);
    await act(async () => vi.advanceTimersByTimeAsync(6000));
    expect(screen.getByTestId('snapshot').textContent).toContain('mission-1');
    expect(screen.getByTestId('snapshot').textContent).toContain('robot-1');
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByTestId('snapshot').textContent).toContain('mission-2');
    expect(screen.getByTestId('snapshot').textContent).toContain('robot-2');
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByTestId('snapshot').textContent).toContain('mission-3');
    expect(screen.getByTestId('snapshot').textContent).toContain('robot-3');
  });

  it.each([['operator', 'robot-01'], [null, null]])('배정/해제(%s) 완료는 목록 GET을 기다리지 않는다', async (operator, robotId) => {
    const completed = vi.fn();
    function AssignmentConsumer() {
      const { assignOperatorAndRobot } = useMissions();
      return <button onClick={() => {
        void assignOperatorAndRobot(10, operator, robotId).then(completed);
      }}>assign</button>;
    }
    axios.get.mockImplementation(() => new Promise(() => {}));
    axios.put.mockResolvedValue({ data: { id: 10, robotId } });
    render(<MissionProvider authKey="test-token"><AssignmentConsumer /></MissionProvider>);
    await act(async () => screen.getByText('assign').click());
    expect(completed).toHaveBeenCalledWith({ id: 10, robotId });
    expect(axios.get).toHaveBeenCalledTimes(4);
  });

});
