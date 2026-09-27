import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from '../router-hooks';
import './MissionRobotSelect.css';
import { useMissions } from '../context/MissionContext';

function assignmentErrorMessage(error) {
  const status = error.response?.status;
  if (!error.response) return '서버에 연결하지 못했습니다. 네트워크와 서버 실행 상태를 확인해주세요.';
  if (status === 401) return '로그인이 만료되었습니다. 다시 로그인해주세요.';
  if (status === 403) return '로봇을 배정할 권한이 없습니다. 계정 권한을 확인해주세요.';
  if (status >= 400 && status < 500) {
    const data = error.response.data;
    const message = typeof data === 'string' ? data : data?.message || data?.error;
    if (typeof message === 'string' && message.trim()) return message.trim();
    if (status === 409) return '로봇 또는 구역의 배정 조건이 변경되었습니다. 최신 상태를 확인한 뒤 다시 선택해주세요.';
  }
  return '서버에서 로봇 배정을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.';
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
      // 💡 3단계: 로봇 선택 완료 시점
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
          alert(assignmentErrorMessage(error));
          void Promise.allSettled([fetchMissions(), fetchAvailableRobots()]);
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
    <div className="select_container">
      <div className="step_indicator">
        <span className={step === 1 ? 'active' : ''}>1. 미션 설정</span>
        <span className="arrow">→</span>
        <span className={step === 2 ? 'active' : ''}>2. 구역 선택</span>
        <span className="arrow">→</span>
        <span className={step === 3 ? 'active' : ''}>3. 로봇 선택</span>
      </div>

      {step === 1 && (
        <section className="mission_section">
          <h2 className="section_title">현장 미션 선택</h2>
          <p className="section_subtitle">상황을 확인하고 지원할 현장을 선택하세요.</p>
          <div className="card_grid">
            {missions.map((m) => {
              const isCompleted = m.status === "COMPLETED";
              return (
                <button type="button"
                  key={`m-${m.id}`}
                  className="item_card mission_card"
                  disabled={isCompleted || isAssigning}
                  onClick={() => !isCompleted && selectHandler('missionId', m.id)}>
                  <span className="mission_tag">Mission</span>
                  <h3 className="card_title">{m.description} {isCompleted && "(종료된 미션)"}</h3>
                  <span className="action_label">
                    {isCompleted ? "선택불가" : "선택하기"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="zone_section">
          <h2 className="section_title">담당 구역 선택</h2>
          <p className="section_subtitle">선택한 미션 현장에서 본인이 진입할 세부 구역을 선택하세요.</p>
          <div className="card_grid">
            {selectedMission && selectedMission.zones && selectedMission.zones.map((z) => {
              const isTaken = z.operator !== null && z.operator !== undefined && z.operator !== ""
              || z.status === 'COMPLETED';

              return (
                <button type="button"
                  key={`z-${z.id}`}
                  className={`item_card zone_card ${isTaken ? 'disabled_card' : ''}`}
                  disabled={isTaken || isAssigning}
                  onClick={() => !isTaken && selectHandler('zoneId', z.id)}
                >
                  <span className='zone_tag'>Zone</span>
                  <h3 className='card_title'>{z.zoneName}</h3>
                  <span className='action_label'>
                    {z.status === 'COMPLETED' ? '탐색 완료' :
                    isTaken ? `배정 불가 (${z.operator})` : '선택하기'}
                  </span>
                </button>
              );
            })}
          </div>
          <button type="button" className="back_btn" disabled={isAssigning} onClick={() => {
            setLocalSelection({ missionId: null, zoneId: null, robotId: null });
            setStep(1);
          }}>이전 단계로</button>
        </section>
      )}

      {step === 3 && (
        <section className="robot_section">
          <h2 className="section_title">투입 로봇 선택</h2>
          <p className="section_subtitle">현장에 투입 가능한 ARES 로봇을 선택하세요.</p>
          <div className="card_grid">
            {availableRobots.map((r) => {
              const isRobotBusy = busyRobotIds.includes(String(r.robot_key));
              const isUnavailable = r.status !== '온라인';
              const canNotSelect = isRobotBusy || isUnavailable;

              return (
                <button type="button"
                  key={`r-${r.id}`} 
                  className={`item_card robot_card ${canNotSelect ? 'disabled_card' : ''}`} 
                  disabled={canNotSelect || isAssigning}
                  onClick={() => !canNotSelect && selectHandler('robotId', r.robot_key)}
                >
                  <div className="robot_icon">🤖</div>
                  <h3 className="card_title">{r.robot_key}</h3>
                  <p className="robot_status" style={{ color: r.status === '온라인' ? '#10b981' : '#ef4444' }}>
                    {r.status} {isRobotBusy && "(임무 중)"}
                  </p>
                </button>
              );
            })}
          </div>
          <button type="button" className="back_btn" disabled={isAssigning} onClick={() => {
            setLocalSelection(prev => ({ ...prev, zoneId: null, robotId: null }));
            setStep(2);
          }}>{isAssigning ? '배정 처리 중...' : '이전 단계로'}</button>
        </section>
      )}
    </div>
  );
}

export default MissionRobotSelect;
