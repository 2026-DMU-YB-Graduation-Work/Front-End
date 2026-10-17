import React, { StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Robot3DView from './Robot3DView';

const { clients } = vi.hoisted(() => ({ clients: [] }));
vi.mock('@react-three/fiber', () => ({
  Canvas: () => null,
  useFrame: vi.fn(),
  useThree: vi.fn(),
}));
vi.mock('@react-three/drei', () => ({
  OrbitControls: () => null,
  Grid: () => null,
  Line: () => null,
  Text: () => null,
  useTexture: vi.fn(),
}));
vi.mock('sockjs-client', () => ({ default: vi.fn() }));
vi.mock('@stomp/stompjs', () => ({
  Client: class {
    constructor(options) {
      this.options = options;
      this.activate = vi.fn();
      this.deactivate = vi.fn().mockResolvedValue();
      this.subscribe = vi.fn((topic, handler) => { this.receive = handler; });
      clients.push(this);
    }
  },
}));

const sendPosition = (client, robotId, posX, posY, scope = {}) => act(() => client.receive({
  body: JSON.stringify({ robotId, ...scope, position: { posX, posY, heading: 90 } }),
}));

beforeEach(() => { clients.length = 0; sessionStorage.clear(); });

describe('3D 로봇 연결 수명주기', () => {
  it('로봇 변경과 해제 시 위치 및 경로를 초기화하고 이전 연결 이벤트를 무시한다', () => {
    const view = render(<Robot3DView robotId="robot-01" />);
    const first = clients[0];
    act(() => first.options.onConnect());
    sendPosition(first, 'robot-01', 100, 200);
    sendPosition(first, 'robot-01', 102, 203);
    expect(screen.getByText('TRACK POINTS : 2')).toBeTruthy();
    expect(screen.getByText('2.00')).toBeTruthy();

    view.rerender(<Robot3DView robotId="robot-02" />);
    const second = clients[1];
    expect(first.deactivate).toHaveBeenCalledOnce();
    expect(screen.getByText('TRACK POINTS : 0')).toBeTruthy();
    expect(screen.getByText(/CONNECTION WAITING/)).toBeTruthy();
    act(() => second.options.onConnect());
    sendPosition(second, 'robot-02', 400, 500);
    sendPosition(first, 'robot-01', 150, 250);
    act(() => {
      first.options.onWebSocketClose();
      first.options.onConnect();
    });
    expect(first.subscribe).toHaveBeenCalledOnce();
    expect(screen.getByText(/POSITION TRACKING/)).toBeTruthy();
    expect(screen.getByText('TRACK POINTS : 1')).toBeTruthy();
    expect(screen.getAllByText('0.00')).toHaveLength(2);

    view.rerender(<Robot3DView robotId={null} />);
    expect(second.deactivate).toHaveBeenCalledOnce();
    expect(clients).toHaveLength(2);
    expect(screen.getByText(/CONNECTION WAITING/)).toBeTruthy();
    expect(screen.getByText('TRACK POINTS : 0')).toBeTruthy();
    expect(screen.getByText('ROBOT : -')).toBeTruthy();
  });

  it('동일 로봇의 미션 또는 구역 변경 시 경로와 원점을 새로 시작한다', () => {
    const view = render(<Robot3DView robotId="robot-01" missionId={1} zoneId={10} />);
    const first = clients[0];
    act(() => first.options.onConnect());
    sendPosition(first, 'robot-01', 100, 200, { missionId: 1 });
    sendPosition(first, 'robot-01', 102, 203, { missionId: 1 });
    expect(screen.getByText('TRACK POINTS : 2')).toBeTruthy();

    view.rerender(<Robot3DView robotId="robot-01" missionId={2} zoneId={10} />);
    expect(first.deactivate).toHaveBeenCalledOnce();
    expect(screen.getByText('TRACK POINTS : 0')).toBeTruthy();
    const second = clients[1];
    act(() => second.options.onConnect());
    sendPosition(second, 'robot-01', 400, 500, { missionId: 2 });
    sendPosition(first, 'robot-01', 103, 204, { missionId: 1 });
    expect(screen.getByText('TRACK POINTS : 1')).toBeTruthy();
    expect(screen.getAllByText('0.00')).toHaveLength(2);

    view.rerender(<Robot3DView robotId="robot-01" missionId={2} zoneId={20} />);
    expect(second.deactivate).toHaveBeenCalledOnce();
    expect(screen.getByText('TRACK POINTS : 0')).toBeTruthy();
    const third = clients[2];
    act(() => third.options.onConnect());
    sendPosition(third, 'robot-01', 800, 900, { missionId: 2 });
    expect(screen.getAllByText('0.00')).toHaveLength(2);
  });

  it('명시된 다른 미션과 미귀속 센서는 무시하고 기존 미션 미제공 센서는 수용한다', () => {
    const view = render(<Robot3DView robotId="robot-01" missionId="7" zoneId={10} />);
    const client = clients[0];
    act(() => client.options.onConnect());
    sendPosition(client, 'robot-01', 100, 200, { missionId: null });
    sendPosition(client, 'robot-01', 101, 201, { missionId: 8 });
    expect(screen.getByText('TRACK POINTS : 0')).toBeTruthy();
    sendPosition(client, 'robot-01', 400, 500, { missionId: 7 });
    expect(screen.getByText('TRACK POINTS : 1')).toBeTruthy();
    expect(screen.getAllByText('0.00')).toHaveLength(2);
    sendPosition(client, 'robot-01', 401, 502);
    expect(screen.getByText('TRACK POINTS : 2')).toBeTruthy();

    view.rerender(<Robot3DView robotId="robot-01" />);
    const robotOnly = clients[1];
    act(() => robotOnly.options.onConnect());
    sendPosition(robotOnly, 'robot-01', 100, 200, { missionId: null });
    expect(screen.getByText('TRACK POINTS : 1')).toBeTruthy();
  });

  it('같은 배정으로 돌아오면 저장 경로를 복원하고 다른 배정과 섞지 않는다', () => {
    const props = { robotId: 'robot-01', missionId: 1, zoneId: 10 };
    const view = render(<Robot3DView {...props} />);
    act(() => clients[0].options.onConnect());
    sendPosition(clients[0], 'robot-01', 100, 200, { missionId: 1 });
    sendPosition(clients[0], 'robot-01', 102, 203, { missionId: 1 });
    view.unmount();

    const restored = render(<Robot3DView {...props} />);
    expect(screen.getByText('TRACK POINTS : 2')).toBeTruthy();
    expect(screen.getByText('2.00')).toBeTruthy();
    act(() => clients[1].options.onConnect());
    sendPosition(clients[1], 'robot-01', 104, 205, { missionId: 1 });
    expect(screen.getByText('TRACK POINTS : 3')).toBeTruthy();
    expect(screen.getByText('4.00')).toBeTruthy();
    restored.rerender(<Robot3DView {...props} zoneId={20} />);
    expect(screen.getByText('TRACK POINTS : 0')).toBeTruthy();
  });

  it('StrictMode에서 이미 정리된 연결의 늦은 성공 콜백은 구독을 만들지 않는다', () => {
    const view = render(<StrictMode><Robot3DView robotId="robot-01" /></StrictMode>);
    expect(clients).toHaveLength(2);
    const [discarded, current] = clients;
    act(() => discarded.options.onConnect());
    expect(discarded.subscribe).not.toHaveBeenCalled();
    expect(screen.getByText(/CONNECTION WAITING/)).toBeTruthy();
    act(() => current.options.onConnect());
    expect(screen.getByText(/POSITION TRACKING/)).toBeTruthy();
    view.unmount();
    act(() => current.options.onConnect());
    expect(current.subscribe).toHaveBeenCalledOnce();
    expect(current.deactivate).toHaveBeenCalledOnce();
  });
});
