import { describe, expect, it, vi } from 'vitest';
import { stopRobotBeforeLogout } from './logout';

describe('로그아웃 전 로봇 안전 정지', () => {
  it('현재 토큰으로 긴급 정지 API를 호출한다', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true });
    const stopped = await stopRobotBeforeLogout({
      robotId: 'robot-01', token: 'active-token', fetchImpl
    });

    expect(stopped).toBe(true);
    expect(fetchImpl).toHaveBeenCalledWith(
      expect.stringContaining('/robots/robot-01/command/stop'),
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'Bearer active-token' }
      })
    );
  });

  it('정지 응답 실패 시 watchdog 대기 후 실패 상태를 반환한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const stopped = await stopRobotBeforeLogout({
      robotId: 'robot-01',
      token: 'active-token',
      fetchImpl: vi.fn().mockRejectedValue(new Error('offline')),
      watchdogWaitMs: 0,
    });
    expect(stopped).toBe(false);
  });
});
