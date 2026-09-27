import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from '../router-hooks';
import { useMissions } from '../context/MissionContext';
import WebBackground from '../components/WebBackground';

// ─── 공통 스타일 ──────────────────────────────────────────
const SECTION_TITLE = 'mb-1.5 text-2xl font-extrabold tracking-[-0.2px] text-ares-text';
const SECTION_SUB = 'mb-7 font-mono text-[13px] text-ares-text/60';
const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4';

// 카드는 main 코드대로 <button> — 선택 불가 상태는 disabled로 표현
const CARD =
  'group relative flex min-h-[150px] w-full cursor-pointer flex-col rounded-2xl border border-white/8 bg-ares-panel p-5 text-left backdrop-blur-[10px] transition-all duration-200 ' +
  'enabled:hover:-translate-y-0.5 enabled:hover:border-mint/60 enabled:hover:shadow-[0_0_24px_rgba(0,215,204,0.12)] ' +
  'disabled:cursor-not-allowed disabled:border-white/5 disabled:bg-white/2 disabled:opacity-45';

const TAG = 'mb-3 inline-block w-fit rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[1.5px]';
const CARD_TITLE = 'mb-4 flex-1 text-base font-bold leading-snug text-ares-text';
const ACTION = 'font-mono text-xs font-bold tracking-[0.5px]';

const BACK_BTN =
  'mt-8 cursor-pointer rounded-lg border border-white/15 px-5 py-2.5 font-mono text-xs font-bold tracking-[1px] text-ares-text/70 transition-colors duration-200 hover:border-mint/50 hover:text-mint disabled:cursor-wait disabled:opacity-50';

const EMPTY = 'col-span-full rounded-2xl border border-dashed border-white/10 py-12 text-center font-mono text-sm text-ares-text/40';

// 단계 표시
function StepIndicator({ step }) {
  const steps = ['미션 설정', '구역 선택', '로봇 선택'];
  return (
    <div className="mb-10 flex flex-wrap items-center gap-2">
      {steps.map((label, idx) => {
        const n = idx + 1;
        const isActive = step === n;
        const isDone = step > n;
        return (
          <React.Fragment key={label}>
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 font-mono text-xs font-bold tracking-[0.5px] transition-colors duration-200 ${
                isActive
                  ? 'border-mint bg-mint/12 text-mint shadow-[0_0_16px_rgba(0,215,204,0.18)]'
                  : isDone
                    ? 'border-mint/30 text-mint/70'
                    : 'border-white/10 text-ares-text/35'
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex size-5 items-center justify-center rounded-full text-[10px] ${
                  isActive ? 'bg-mint text-ares-bg' : isDone ? 'bg-mint/25 text-mint' : 'bg-white/8 text-ares-text/40'
                }`}
              >
                {isDone ? '✓' : n}
              </span>
              {n}. {label}
            </span>
            {n < steps.length && (
              <span aria-hidden="true" className={`font-mono text-sm ${step > n ? 'text-mint/60' : 'text-ares-text/20'}`}>→</span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

function MissionRobotSelect({ setSelection }) {
  const navigate = useNavigate();
  const {
    missions,
    availableRobots,
    assignOperatorAndRobot,
    fetchMissions,
    fetchAvailableRobots
  } = useMissions();

  const currentOperator = localStorage.getItem("username") || "현장 운영자";

  // ─── 로직은 main 코드와 동일 ───
  const getSessionValue = (key) => {
    const val = sessionStorage.getItem(key);
    if (!val || val === "undefined") return null;
    try {
      return JSON.parse(val);
    } catch {
      return null;
    }
  };

  const getSelectionStep = (selection) => {
    if (selection?.missionId && selection?.zoneId && !selection?.robotId) return 3;
    if (selection?.missionId && !selection?.zoneId) return 2;
    return 1;
  };

  const [localSelection, setLocalSelection] = useState(() => {
    const saved = getSessionValue('temp_select_step');
    return saved ? saved : { missionId: null, zoneId: null, robotId: null };
  });
  const [step, setStep] = useState(() => getSelectionStep(localSelection));
  const [isAssigning, setIsAssigning] = useState(false);
  const assigningRef = useRef(false);

  useEffect(() => {
    fetchMissions();
    fetchAvailableRobots();
  }, [fetchAvailableRobots, fetchMissions]);

  useEffect(() => {
    sessionStorage.setItem('temp_select_step', JSON.stringify(localSelection));
  }, [localSelection]);

  const selectedMission = missions.find(m => {
    return localSelection.missionId && Number(m.id) === Number(localSelection.missionId);
  });

  const selectHandler = async (key, value) => {
    if (assigningRef.current) return;
    const currentSaved = getSessionValue('temp_select_step') || localSelection;
    const updated = { ...currentSaved, [key]: value };

    if (key === 'missionId') {
      setLocalSelection(updated);
      setStep(2);
    } else if (key === 'zoneId') {
      setLocalSelection(updated);
      setStep(3);
    } else {
      // 3단계: 로봇 선택 완료 시점
      if (!updated.zoneId) {
        alert("선택된 구역 정보가 올바르지 않습니다. 구역 선택 단계로 돌아갑니다.");
        setStep(2);
        return;
      }

      // 백엔드 API 통신
      if (assignOperatorAndRobot) {
        assigningRef.current = true;
        setIsAssigning(true);
        sessionStorage.setItem('assignment_pending', 'true');
        try {
          await assignOperatorAndRobot(updated.zoneId, currentOperator, value);
          await Promise.all([fetchMissions(), fetchAvailableRobots()]);
        } catch (error) {
          sessionStorage.removeItem('assignment_pending');
          console.error("배정 API 호출 실패:", error);
          alert("서버 통신 중 오류가 발생했습니다.");
          return;
        } finally {
          assigningRef.current = false;
          setIsAssigning(false);
        }
      }

      // 서버 배정 성공 후에만 전역 선택 상태를 확정한다.
      setLocalSelection(updated);
      if (setSelection) setSelection(updated);
      sessionStorage.setItem("current_selection", JSON.stringify(updated));
      sessionStorage.removeItem('temp_select_step');
      sessionStorage.removeItem('assignment_pending');
      alert("미션, 구역 및 투입 로봇 배정이 완료되었습니다!");
      navigate('/');
    }
  };

  const busyRobotIds = missions
    .flatMap(m => m.zones || [])
    .filter(z => z.robotId !== null && z.robotId !== undefined)
    .map(z => String(z.robotId));

  return (
    <div className="relative min-h-[calc(100vh-80px)] overflow-hidden bg-ares-bg px-5 pb-24 pt-10">
      <WebBackground />

      <div className="relative z-1 mx-auto max-w-[1000px]">
        <span className="mb-4 inline-flex items-center gap-[7px] font-mono text-[10px] font-medium tracking-[2px] text-mint">
          <span className="inline-block size-[7px] rounded-full bg-mint shadow-[0_0_8px_rgba(0,215,204,0.7)] animate-heartbeat" />
          DEPLOYMENT SETUP · {currentOperator}
        </span>

        <StepIndicator step={step} />

        {/* 배정 처리 중 안내 */}
        {isAssigning && (
          <div className="mb-6 flex items-center gap-3 rounded-lg border border-mint/30 bg-mint/8 px-4 py-3 font-mono text-xs text-mint">
            <span className="inline-block size-4 rounded-full border-2 border-mint/25 border-t-mint animate-spin" />
            서버에 배정 정보를 등록하고 있습니다...
          </div>
        )}

        {/* ─── 1단계: 미션 ─── */}
        {step === 1 && (
          <section className="animate-fade-up">
            <h2 className={SECTION_TITLE}>현장 미션 선택</h2>
            <p className={SECTION_SUB}>
              <span className="mr-1 text-mint">&gt;</span> 상황을 확인하고 지원할 현장을 선택하세요.
              <span className="text-mint animate-blink">_</span>
            </p>
            <div className={GRID}>
              {missions.length > 0 ? missions.map((m) => {
                const isCompleted = m.status === "COMPLETED";
                return (
                  <button type="button"
                    key={`m-${m.id}`}
                    className={CARD}
                    disabled={isCompleted || isAssigning}
                    onClick={() => !isCompleted && selectHandler('missionId', m.id)}
                  >
                    <span className={`${TAG} border-mint/40 bg-mint/10 text-mint`}>Mission</span>
                    <h3 className={CARD_TITLE}>{m.description} {isCompleted && "(종료된 미션)"}</h3>
                    <span className={`${ACTION} ${isCompleted ? 'text-ares-text/40' : 'text-mint'}`}>
                      {isCompleted ? "선택불가" : "선택하기"}
                      {!isCompleted && <span aria-hidden="true" className="inline-block transition-transform duration-200 group-enabled:group-hover:translate-x-1"> →</span>}
                    </span>
                  </button>
                );
              }) : (
                <div className={EMPTY}>진행 중인 미션이 없습니다.</div>
              )}
            </div>
          </section>
        )}

        {/* ─── 2단계: 구역 ─── */}
        {step === 2 && (
          <section className="animate-fade-up">
            <h2 className={SECTION_TITLE}>담당 구역 선택</h2>
            <p className={SECTION_SUB}>
              <span className="mr-1 text-mint">&gt;</span> 선택한 미션 현장에서 본인이 진입할 세부 구역을 선택하세요.
              <span className="text-mint animate-blink">_</span>
            </p>
            <div className={GRID}>
              {selectedMission && selectedMission.zones && selectedMission.zones.length > 0 ? selectedMission.zones.map((z) => {
                const isTaken = z.operator !== null && z.operator !== undefined && z.operator !== ""
                || z.status === 'COMPLETED';

                return (
                  <button type="button"
                    key={`z-${z.id}`}
                    className={CARD}
                    disabled={isTaken || isAssigning}
                    onClick={() => !isTaken && selectHandler('zoneId', z.id)}
                  >
                    <span className={`${TAG} border-warning/40 bg-warning/10 text-warning`}>Zone</span>
                    <h3 className={CARD_TITLE}>{z.zoneName}</h3>
                    <span className={`${ACTION} ${
                      z.status === 'COMPLETED' ? 'text-safe' : isTaken ? 'text-danger/80' : 'text-mint'
                    }`}>
                      {z.status === 'COMPLETED' ? '탐색 완료' :
                      isTaken ? `배정 불가 (${z.operator})` : '선택하기'}
                      {!isTaken && <span aria-hidden="true" className="inline-block transition-transform duration-200 group-enabled:group-hover:translate-x-1"> →</span>}
                    </span>
                  </button>
                );
              }) : (
                <div className={EMPTY}>설정된 구역이 없습니다.</div>
              )}
            </div>
            <button type="button" className={BACK_BTN} disabled={isAssigning} onClick={() => {
              setLocalSelection({ missionId: null, zoneId: null, robotId: null });
              setStep(1);
            }}><span aria-hidden="true">← </span>이전 단계로</button>
          </section>
        )}

        {/* ─── 3단계: 로봇 ─── */}
        {step === 3 && (
          <section className="animate-fade-up">
            <h2 className={SECTION_TITLE}>투입 로봇 선택</h2>
            <p className={SECTION_SUB}>
              <span className="mr-1 text-mint">&gt;</span> 현장에 투입 가능한 ARES 로봇을 선택하세요.
              <span className="text-mint animate-blink">_</span>
            </p>
            <div className={GRID}>
              {availableRobots.length > 0 ? availableRobots.map((r) => {
                const isRobotBusy = busyRobotIds.includes(String(r.robot_key));
                const isUnavailable = r.status !== '온라인';
                const canNotSelect = isRobotBusy || isUnavailable;
                const isOnline = r.status === '온라인';

                return (
                  <button type="button"
                    key={`r-${r.id}`}
                    className={CARD}
                    disabled={canNotSelect || isAssigning}
                    onClick={() => !canNotSelect && selectHandler('robotId', r.robot_key)}
                  >
                    <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-mint/25 bg-mint/8 text-2xl">🤖</div>
                    <h3 className={`${CARD_TITLE} font-mono tracking-[1px]`}>{r.robot_key}</h3>
                    <p className={`inline-flex items-center gap-1.5 ${ACTION} ${isOnline ? 'text-safe' : 'text-danger'}`}>
                      <span className={`inline-block size-1.5 rounded-full ${isOnline ? 'bg-safe animate-heartbeat' : 'bg-danger'}`} />
                      {r.status} {isRobotBusy && "(임무 중)"}
                    </p>
                  </button>
                );
              }) : (
                <div className={EMPTY}>등록된 로봇이 없습니다.</div>
              )}
            </div>
            <button type="button" className={BACK_BTN} disabled={isAssigning} onClick={() => {
              setLocalSelection(prev => ({ ...prev, zoneId: null, robotId: null }));
              setStep(2);
            }}>{isAssigning ? '배정 처리 중...' : (<><span aria-hidden="true">← </span>이전 단계로</>)}</button>
          </section>
        )}
      </div>
    </div>
  );
}

export default MissionRobotSelect;