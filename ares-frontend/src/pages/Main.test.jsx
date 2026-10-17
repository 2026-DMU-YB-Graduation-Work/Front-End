import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Main from './Main';

vi.mock('../components/Robot3DView', () => ({
  default: ({ robotId, missionId, zoneId }) => (
    <output data-testid="tracking-scope">{JSON.stringify([robotId, missionId, zoneId])}</output>
  ),
}));

vi.mock('../router', () => ({ Link: ({ children }) => <div>{children}</div> }));
vi.mock('../router-hooks', () => ({ useNavigate: () => vi.fn() }));
vi.mock('../context/MissionContext', () => ({ useMissions: () => ({ missions: [] }) }));
vi.mock('../hooks/useSurvivors', () => ({ default: () => ({ patient: [], loading: false }) }));
vi.mock('../components/AuthenticatedMjpeg', () => ({
  default: ({ onConnected, onError }) => <>
    <button onClick={onConnected}>프레임 수신</button>
    <button onClick={() => onError(new Error('영상 지연'))}>스트림 오류</button>
  </>,
}));

const props = { isLive: true, selection: { robotId: 'robot-01' }, resetSelection: vi.fn() };
describe('홈 영상 연결 표시', () => {
  it('현재 미션과 구역을 3D 경로의 배정 범위로 전달한다', () => {
    const view = render(<Main {...props} selection={{ robotId: 'robot-01', missionId: 1, zoneId: 10 }} />);
    expect(screen.getByTestId('tracking-scope').textContent).toBe('["robot-01",1,10]');
    view.rerender(<Main {...props} selection={{ robotId: 'robot-01', missionId: 2, zoneId: 20 }} />);
    expect(screen.getByTestId('tracking-scope').textContent).toBe('["robot-01",2,20]');
  });

  it('실제 프레임 수신 후 연결을 표시하고 오류·재시도를 구분한다', () => {
    render(<Main {...props} />);
    expect(screen.getByText(/영상 연결 중/)).toBeTruthy();
    expect(screen.queryByText(/영상 수신 중/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '프레임 수신' }));
    expect(screen.getByText(/영상 수신 중/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '스트림 오류' }));
    expect(screen.getByRole('alert').textContent).toContain('영상 지연');
    expect(screen.getByText(/영상 수신 중단/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '영상 다시 연결' }));
    expect(screen.getByText(/영상 연결 중/)).toBeTruthy();
    expect(screen.queryByText(/YOLOv8 Active|서버 연결됨/)).toBeNull();
  });

  it('로봇 변경 및 중단 후 재시작 시 새 프레임을 기다린다', () => {
    const view = render(<Main {...props} />);
    fireEvent.click(screen.getByRole('button', { name: '프레임 수신' }));
    const nextProps = { ...props, selection: { robotId: 'robot-02' } };
    view.rerender(<Main {...nextProps} />);
    expect(screen.getByText(/영상 연결 중/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '프레임 수신' }));
    view.rerender(<Main {...nextProps} isLive={false} />);
    expect(screen.getByText(/카메라 연결 대기 중/)).toBeTruthy();
    view.rerender(<Main {...nextProps} />);
    expect(screen.getByText(/영상 연결 중/)).toBeTruthy();
  });
});
