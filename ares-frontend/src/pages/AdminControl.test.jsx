import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminControl from './AdminControl';

const mock = vi.hoisted(() => ({ video: null, missions: [] }));
vi.mock('../context/MissionContext', () => ({ useMissions: () => ({ missions: mock.missions }) }));
vi.mock('../components/WebBackground', () => ({ default: () => null }));
vi.mock('../components/AuthenticatedMjpeg', () => ({ default: (props) => {
  mock.video = props;
  return <div data-testid="stream">{props.robotId}</div>;
} }));

function selectZone(mission = '1', zone = '10') {
  fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: mission } });
  fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: zone } });
}
function sensor(extra = {}) {
  return { robotId: 'robot-01', missionId: 1, measuredAt: Date.now(),
    environmentMeasuredAt: Date.now(), temperature: 31, humidity: 55, ...extra };
}
function response(data) { return { ok: true, status: 200, json: async () => data }; }

describe('관리자 관제의 영상과 환경 측정 신선도', () => {
  beforeEach(() => {
    mock.missions = [
      { id: 1, status: 'IN_PROGRESS', sido: '서울', zones: [{ id: 10, operator: 'operator', robotId: 'robot-01', zoneName: 'A' }] },
      { id: 2, status: 'IN_PROGRESS', sido: '부산', zones: [{ id: 20, operator: 'operator', robotId: 'robot-01', zoneName: 'B' }] },
    ];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(sensor())));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('실제 프레임 수신 전에는 LIVE를 표시하지 않고 오류 후 다시 연결한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<AdminControl />);
    selectZone();
    expect(screen.queryByText('LIVE')).toBeNull();
    expect(screen.getByText('연결 중')).toBeTruthy();
    act(() => mock.video.onConnected());
    expect(screen.getByText('LIVE')).toBeTruthy();
    act(() => mock.video.onError(new Error('stale frame')));
    expect(screen.queryByText('LIVE')).toBeNull();
    expect(screen.queryByTestId('stream')).toBeNull();
    fireEvent.click(screen.getByText('영상 다시 연결'));
    expect(screen.getByText('연결 중')).toBeTruthy();
    expect(screen.getByTestId('stream')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('31.0°C')).toBeTruthy());
  });

  it.each([
    [null, '측정 시각 미확인'], [-6000, '오래된 측정'], [1000, '측정 시각 미확인'],
  ])('온습도 기준 시각 %s를 최신 센서 프레임으로 대체하지 않는다', async (offset, label) => {
    globalThis.fetch.mockResolvedValue(response(sensor({ environmentMeasuredAt: offset === null ? null : Date.now() + offset })));
    render(<AdminControl />);
    selectZone();
    await waitFor(() => expect(screen.getByText(label)).toBeTruthy());
    expect(screen.queryByText('31.0°C')).toBeNull();
    expect(screen.queryByText('55.0%')).toBeNull();
  });

  it('같은 로봇도 미션 변경 시 영상과 센서를 초기화하고 이전 콜백을 무시한다', async () => {
    const view = render(<AdminControl />);
    selectZone();
    await waitFor(() => expect(screen.getByText('31.0°C')).toBeTruthy());
    act(() => mock.video.onConnected());
    const oldVideo = mock.video;
    globalThis.fetch.mockResolvedValue(response(sensor({ missionId: 1, temperature: 99 })));
    selectZone('2', '20');
    await act(async () => {});
    expect(screen.queryByText('31.0°C')).toBeNull();
    expect(screen.queryByText('99.0°C')).toBeNull();
    expect(screen.queryByText('LIVE')).toBeNull();
    act(() => mock.video.onConnected());
    act(() => oldVideo.onError(new Error('old scope')));
    expect(screen.getByText('LIVE')).toBeTruthy();
    // A robot reassignment in the same selected zone also restarts its stream.
    mock.missions[1].zones[0].robotId = 'robot-02';
    view.rerender(<AdminControl />);
    expect(screen.queryByText('LIVE')).toBeNull();
    expect(screen.getByTestId('stream').textContent).toBe('robot-02');
  });

  it('미션 전환 전에 시작한 센서 응답이 늦게 도착해도 새 미션을 덮지 않는다', async () => {
    let resolveOld;
    globalThis.fetch.mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve; }))
      .mockResolvedValue(response(sensor({ missionId: 2, temperature: 22 })));
    render(<AdminControl />);
    selectZone();
    selectZone('2', '20');
    await waitFor(() => expect(screen.getByText('22.0°C')).toBeTruthy());
    await act(async () => resolveOld(response(sensor({ temperature: 99 }))));
    expect(screen.getByText('22.0°C')).toBeTruthy();
    expect(screen.queryByText('99.0°C')).toBeNull();
  });
  it.each([99, null])('다른 미션 또는 미배정 센서(%s)는 표시하지 않는다', async (missionId) => {
    globalThis.fetch.mockResolvedValue(response(sensor({ missionId })));
    render(<AdminControl />);
    selectZone();
    await act(async () => {});
    expect(screen.queryByText('31.0°C')).toBeNull();
    expect(screen.getByText('미수신')).toBeTruthy();
  });

});
