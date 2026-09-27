import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from '../router-components';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MissionRobotSelect from './MissionRobotSelect';

const { context } = vi.hoisted(() => ({ context: {} }));
vi.mock('../context/MissionContext', () => ({ useMissions: () => context }));

describe('미션 로봇 배정', () => {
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

  it.each([
    [{ response: { status: 409, data: '로봇에 안전 정지 잠금이 남아 있습니다.' } }, '로봇에 안전 정지 잠금이 남아 있습니다.'],
    [{ response: { status: 409, data: { error: '다른 운영자가 탐색 중인 구역입니다.' } } }, '다른 운영자가 탐색 중인 구역입니다.'],
    [{ response: { status: 401, data: '' } }, '로그인이 만료되었습니다. 다시 로그인해주세요.'],
    [new Error('Network Error'), '서버에 연결하지 못했습니다. 네트워크와 서버 실행 상태를 확인해주세요.'],
  ])('배정 실패 사유를 표시하고 선택을 확정하지 않는다 (%j)', async (error, message) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    context.assignOperatorAndRobot.mockRejectedValueOnce(error);
    const setSelection = vi.fn();
    render(<MemoryRouter><MissionRobotSelect setSelection={setSelection} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /화재 구조/ }));
    fireEvent.click(screen.getByRole('button', { name: /A 구역/ }));
    const robot = screen.getByRole('button', { name: /robot-01/ });
    fireEvent.click(robot);

    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(message));
    expect(setSelection).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('current_selection')).toBeNull();
    expect(sessionStorage.getItem('assignment_pending')).toBeNull();
    expect(JSON.parse(sessionStorage.getItem('temp_select_step')).robotId).toBeNull();
    await waitFor(() => expect(robot.disabled).toBe(false));
    expect(context.fetchAvailableRobots).toHaveBeenCalledTimes(2);
    expect(context.fetchMissions).toHaveBeenCalledTimes(2);

    // 실패 뒤 재시도에 성공한 경우에만 선택을 확정한다.
    context.assignOperatorAndRobot.mockResolvedValueOnce({});
    fireEvent.click(robot);
    await waitFor(() => expect(setSelection).toHaveBeenCalledWith({ missionId: 1, zoneId: 2, robotId: 'robot-01' }));
    expect(sessionStorage.getItem('assignment_pending')).toBeNull();
  });
});
