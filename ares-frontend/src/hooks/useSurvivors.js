import { useEffect, useState } from 'react';
import { fetchSurvivors, toPatient } from '../utils/survivors';

const REQUEST_TIMEOUT_MS = 10_000;

export default function useSurvivors({ missionId, allowAll = false }) {
  const scope = allowAll ? 'all' : missionId ? `mission:${missionId}` : '';
  const [state, setState] = useState({ scope: '', patient: [], loading: false, error: '', updatedAt: null });

  useEffect(() => {
    if (!scope) return undefined;
    let cancelled = false;
    let activeRequest;
    let timer;
    const load = async () => {
      const controller = new AbortController();
      let deadline;
      let timedOut = false;
      const timeout = new Promise((_, reject) => {
        deadline = window.setTimeout(() => {
          timedOut = true;
          reject(new Error('탐지 조회 시간 초과'));
          controller.abort();
        }, REQUEST_TIMEOUT_MS);
      });
      activeRequest = { controller, deadline };
      try {
        // Include response-body parsing in the deadline, and ignore late results even
        // when a transport fails to honour AbortSignal.
        const records = await Promise.race([
          fetchSurvivors(allowAll ? null : missionId, { signal: controller.signal }),
          timeout,
        ]);
        if (!Array.isArray(records)) throw new Error('탐지 목록 형식 오류');
        if (!cancelled) {
          setState({ scope, patient: records.map(toPatient), loading: false, error: '', updatedAt: new Date() });
        }
      } catch {
        if (!cancelled) {
          setState(previous => ({
            scope,
            patient: previous.scope === scope ? previous.patient : [],
            updatedAt: previous.scope === scope ? previous.updatedAt : null,
            loading: false,
            error: timedOut
              ? '탐지 기록 응답을 10초 동안 받지 못했습니다. 자동으로 다시 시도합니다.'
              : '탐지 기록을 갱신하지 못했습니다. 연결과 로그인 상태를 확인하세요. 자동으로 다시 시도합니다.',
          }));
        }
      } finally {
        // Never let a slow response overlap the next poll or replace a newer scope.
        window.clearTimeout(deadline);
        activeRequest = null;
        if (!cancelled) timer = window.setTimeout(load, 3000);
      }
    };
    void load();
    return () => {
      cancelled = true;
      activeRequest?.controller.abort();
      window.clearTimeout(activeRequest?.deadline);
      window.clearTimeout(timer);
    };
  }, [scope, allowAll, missionId]);

  if (state.scope !== scope || !scope) {
    return { patient: [], loading: Boolean(scope), error: '', updatedAt: null };
  }
  return state;
}
