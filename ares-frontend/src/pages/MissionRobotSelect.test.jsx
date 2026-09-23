import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from '../router-components';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MissionRobotSelect from './MissionRobotSelect';

const { context } = vi.hoisted(() => ({ context: {} }));
vi.mock('../context/MissionContext', () => ({ useMissions: () => context }));

describe('미션 로봇 연속 클릭 방지', () => {
  beforeEach(() => {
    localStorage.setItem('username', 'operator1');
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    context.missions = [{
      id: 1,
      description: '화재 구조',
      status: 'IN_PROGRESS',
      zones: [{ id: 2, zoneName: 'A 구역', status: 'READY', operator: null, robotId: null }]
    }];
    context.availableRobots = [
      { id: 1, robot_key: 'robot-01', status: '온라인' },
      { id: 2, robot_key: 'robot-02', status: '온라인' }
    ];
    context.fetchMissions = vi.fn().mockResolvedValue(undefined);
    context.fetchAvailableRobots = vi.fn().mockResolvedValue(undefined);
    context.assignOperatorAndRobot = vi.fn(() => new Promise(() => {}));
  });

  it('첫 배정 요청이 끝나기 전 두 번째 로봇 클릭을 무시한다', async () => {
    render(
      <MemoryRouter>
        <MissionRobotSelect setSelection={vi.fn()} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /화재 구조/ }));
    fireEvent.click(screen.getByRole('button', { name: /A 구역/ }));
    const firstRobot = screen.getByRole('button', { name: /robot-01/ });
    const secondRobot = screen.getByRole('button', { name: /robot-02/ });
    fireEvent.click(firstRobot);
    fireEvent.click(secondRobot);

    await waitFor(() => expect(context.assignOperatorAndRobot).toHaveBeenCalledTimes(1));
    expect(context.assignOperatorAndRobot).toHaveBeenCalledWith(2, 'operator1', 'robot-01');
    expect(secondRobot.disabled).toBe(true);
  });
});
