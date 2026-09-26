import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Status from './Status';

const response = records => ({ ok: true, json: async () => records });
const records = Array.from({ length: 35 }, (_, i) => ({
  id: i + 1, robotId: 'robot-01', detectedAt: '2026-09-17T10:00:00',
  posX: i, posY: i + 1, priorityScore: i + 1,
  environment: { temperature: 30, humidity: 60, gasLevel: 100, gasUnit: 'adc' },
}));
const flush = () => act(async () => { await Promise.resolve(); });

describe('탐지 목록 API와 화면', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.setItem('token', 'test-token');
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('API 점수순으로 10건만 표시하고 갱신 뒤 선택한 페이지를 유지한다', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(records));
    vi.stubGlobal('fetch', fetchMock);
    render(<Status missionId={42} />);
    expect(screen.getByText('탐지 기록을 불러오고 있습니다.')).toBeTruthy();
    await flush();
    expect(fetchMock.mock.calls[0][0]).toContain('/survivors/mission/42');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer test-token');
    const region = screen.getByRole('region', { name: '탐지 기록 목록' });
    expect(within(region).getAllByRole('listitem')).toHaveLength(10);
    expect(within(region).getAllByRole('listitem')[0].textContent).toContain('탐지 #35');
    expect(screen.getAllByText('X : 34, Y : 35')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '다음' }));
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByText('2 / 4 페이지')).toBeTruthy();
  });

  it('최초 조회 실패를 탐지 0건으로 표시하지 않는다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    render(<Status missionId={42} />);
    await flush();
    expect(screen.getByRole('alert').textContent).toContain('갱신하지 못했습니다');
    expect(screen.queryByText('해당 조건의 탐지 기록이 없습니다.')).toBeNull();
  });

  it('갱신 실패 시 마지막 기록을 보존하되 오래된 결과임을 표시하고 회복한다', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(response(records))
      .mockRejectedValueOnce(new Error('network')).mockResolvedValue(response([]));
    vi.stubGlobal('fetch', fetchMock);
    render(<Status missionId={42} />);
    await flush();
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByRole('alert').textContent).toContain('마지막으로 받은 기록');
    expect(screen.getByText('탐지 #35')).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('해당 조건의 탐지 기록이 없습니다.')).toBeTruthy();
  });

  it('미션 변경 즉시 옛 목록을 숨기고 늦게 도착한 응답도 무시한다', async () => {
    let resolveOld;
    const fetchMock = vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
      .mockResolvedValue(response([{ ...records[0], id: 99 }]));
    vi.stubGlobal('fetch', fetchMock);
    const view = render(<Status missionId={42} />);
    view.rerender(<Status missionId={43} />);
    await flush();
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async () => { resolveOld(response(records)); await Promise.resolve(); });
    expect(screen.getByText('탐지 #99')).toBeTruthy();
    expect(screen.queryByText('탐지 #35')).toBeNull();
  });

  it('조회가 느릴 때 폴링을 중첩하지 않고 미선택이면 전체조회하지 않는다', async () => {
    const fetchMock = vi.fn().mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal('fetch', fetchMock);
    const view = render(<Status />);
    expect(fetchMock).not.toHaveBeenCalled();
    view.rerender(<Status missionId={42} />);
    await act(async () => vi.advanceTimersByTimeAsync(9000));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('응답이 멈추면 시간 초과를 알리고 재시도하며 늦은 응답은 무시한다', async () => {
    let resolveStalled;
    const fetchMock = vi.fn()
      .mockImplementationOnce(() => new Promise(resolve => { resolveStalled = resolve; }))
      .mockResolvedValue(response([{ ...records[0], id: 99 }]));
    vi.stubGlobal('fetch', fetchMock);
    render(<Status missionId={42} />);
    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(screen.getByRole('alert').textContent).toContain('10초');
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByText('탐지 #99')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    await act(async () => { resolveStalled(response(records)); await Promise.resolve(); });
    expect(screen.getByText('탐지 #99')).toBeTruthy();
    expect(screen.queryByText('탐지 #35')).toBeNull();
  });

  it('응답 본문 수신이 멈춰도 마지막 목록을 유지하며 시간 초과를 알린다', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(response(records))
      .mockResolvedValueOnce({ ok: true, json: () => new Promise(() => {}) })
      .mockResolvedValue(response([]));
    vi.stubGlobal('fetch', fetchMock);
    render(<Status missionId={42} />);
    await flush();
    await act(async () => vi.advanceTimersByTimeAsync(13_000));
    expect(screen.getByRole('alert').textContent).toContain('마지막으로 받은 기록');
    expect(screen.getByText('탐지 #35')).toBeTruthy();
    expect(fetchMock.mock.calls[1][1].signal.aborted).toBe(true);
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('해당 조건의 탐지 기록이 없습니다.')).toBeTruthy();
  });
});
