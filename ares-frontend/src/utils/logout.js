import { API_URL } from '../config';

const DEFAULT_WATCHDOG_WAIT_MS = 1600;
const DEFAULT_REQUEST_TIMEOUT_MS = 2500;

export async function stopRobotBeforeLogout({
  robotId,
  token,
  fetchImpl = globalThis.fetch,
  watchdogWaitMs = DEFAULT_WATCHDOG_WAIT_MS,
  requestTimeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
}) {
  const startedAt = Date.now();
  globalThis.window?.dispatchEvent(new Event('ares:stop-robot-control'));
  if (!robotId || !token || !fetchImpl) return true;

  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), requestTimeoutMs);
  try {
    const response = await fetchImpl(
      `${API_URL}/robots/${encodeURIComponent(robotId)}/command/stop`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      }
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return true;
  } catch (error) {
    console.error('로그아웃 전 로봇 긴급 정지 확인 실패:', error);
    const remaining = watchdogWaitMs - (Date.now() - startedAt);
    if (remaining > 0) {
      await new Promise((resolve) => globalThis.setTimeout(resolve, remaining));
    }
    return false;
  } finally {
    globalThis.clearTimeout(timeout);
  }
}
