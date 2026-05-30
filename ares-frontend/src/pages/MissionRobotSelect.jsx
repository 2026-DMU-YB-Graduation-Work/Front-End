import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './MissionRobotSelect.css';
import { useMissions } from '../context/MissionContext';

function MissionRobotSelect({ setSelection }) {
  const navigate = useNavigate();
  const { missions, assignOperatorAndRobot } = useMissions();

  const currentOperator = localStorage.getItem("username") || "현장 운영자";

  const getSessionValue=(key)=>{
    const val = sessionStorage.getItem(key);
    if(!val || val === "undefined") return null;
    try{
      return JSON.parse(val);
    }catch(e){
      return null;
    }
  };
  const [step, setStep] = useState(1);
  
  const [localSelection, setLocalSelection] = useState(()=>{
    const saved = getSessionValue('temp_select_step');
    return saved ? saved : { missionId: null, zoneId: null, robotId: null };
  });

  useEffect(()=>{
    sessionStorage.setItem('temp_select_step', JSON.stringify(localSelection));
    if(localSelection.missionId && step ===1){
       setStep(2);
    }
    
  },[localSelection, step]);


  const robots = [
    { id: 'R-ARES-01', name: 'ARES-01', status: 'Standby' },
    { id: 'R-ARES-02', name: 'ARES-02', status: 'Standby' },
  ];

  const selectedMission = missions.find(m => {
    return localSelection.missionId && Number(m.id) === Number(localSelection.missionId);
  });

  const selectHandler = (key, value) => {
    const updated = { ...localSelection, [key]: value };
    setLocalSelection(updated);
    if (key === 'missionId'){
        setStep(2);
    }else if(key === 'zoneId'){
        setStep(3);
    } else{
        setSelection(updated);
        
        sessionStorage.setItem("current_selection", JSON.stringify(updated));

        if (assignOperatorAndRobot) {
          const currentOperator = localStorage.getItem("username") || "현장 운영자";
          assignOperatorAndRobot(updated.missionId, updated.zoneId, currentOperator);        
        }
        sessionStorage.removeItem('temp_select_step');
        alert("미션, 구역 및 투입 로봇 배정이 완료되었습니다!");
        navigate('/');
    }
  };

  const releaseSelectionHandler=()=>{
    if(window.confirm("현재 배정된 관제를 종료하고 미션을 해제하시겠습니까?")){
      if(assignOperatorAndRobot && localSelection.missionId && localSelection.zoneId){
        assignOperatorAndRobot(localSelection.missionId, localSelection.zoneId, null);
      }

      sessionStorage.removeItem('current_selection');
      sessionStorage.removeItem('temp_select_step');
      setSelection({missionId: null, zoneId:null, robotId:null});

      alert("배정이 초기화 되었습니다. 새로운 미션을 선택해주세요.");
      setStep(1);
    }
  }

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
              const isCompleted = m.status ==="완료";
              return(
                <div 
                  key={m.id} 
                  className="item_card mission_card" 
                  onClick={() => !isCompleted && selectHandler('missionId', m.id)}>
                  <span className="mission_tag">Mission</span>
                  <h3 className="card_title">{m.text} {isCompleted && "(종료된 미션)"}</h3>
                  <span className="action_label">
                    {isCompleted ? "선택불가" : "선택하기"}
                  </span>
                </div>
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
            {selectedMission && selectedMission.zones.map((z) => {
              //다른 사람이 선택했는지 여부
              const isTaken = z.operator !== null;

              return(
                <div
                  key={z.zoneId}
                  className={`item_card zone_card ${isTaken ? 'disabled_card' : ''}`}
                  onClick={()=>!isTaken && selectHandler('zoneId', z.zoneId)}
                >
                  <span className='zone_tag'>Zone</span>
                  <h3 className='card_title'>{z.name}</h3>
                  <span className='action_label'>
                    {isTaken ? `배정 불가 (${z.operator})`: '선택하기'}
                  </span>
                </div>
              );
            })}
          
          </div>
          <button className="back_btn" onClick={() => {
            setLocalSelection(prev => ({...prev, missionId : null}));
            setStep(1);
          }}>이전 단계로</button>
        </section>
      )}

      {step === 3 && (
        <section className="robot_section">
          <h2 className="section_title">투입 로봇 선택</h2>
          <p className="section_subtitle">현장에 투입 가능한 ARES 로봇을 선택하세요.</p>
          <div className="card_grid">
            {robots.map((r) => (
              <div key={r.id} className="item_card robot_card" onClick={() => selectHandler('robotId', r.id)}>
                <div className="robot_icon">🤖</div>
                <h3 className="card_title">{r.name}</h3>
                <p className="robot_status">{r.status}</p>
              </div>
            ))}
          </div>
          <button className="back_btn" onClick={() => {
            setLocalSelection(prev =>({...prev, zoneId:null}));
            setStep(2);
          }}>이전 단계로</button>
        </section>
      )}
      {/* 💡 4단계: 최종 배정 완료 잠금 화면 상태 (새로고침 시 고정 및 안전장치 강화) */}
      {step === 4 && (
        <section className="completed_status_section" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: '60px', marginBottom: '20px' }}>✅</div>
          <h2 className="section_title" style={{ color: '#2563eb', fontWeight: 'bold' }}>미션 및 로봇 투입 완료</h2>
          <p className="section_subtitle" style={{ marginBottom: '40px' }}>
            현재 [{currentOperator}] 대원은 원격 로봇과 동기화되어 실시간 관제 중입니다.
          </p>
          
          <div className="info_summary_box" style={{
            maxWidth: '520px', margin: '0 auto 40px auto', backgroundColor: '#f8fafc',
            padding: '25px', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'left'
          }}>
            {/* 💡 옵셔널 체이닝(?.)을 심어 혹시 모를 비정상 역진입 시에도 렌더링 크래시(흰 화면)를 100% 방어합니다. */}
            <p style={{ margin: '8px 0' }}><strong>📍 연결된 미션 :</strong> {selectedMission?.text || "미션 정보를 읽어오는 중..."}</p>
            <p style={{ margin: '8px 0' }}><strong>🧭 담당 구역 :</strong> {selectedMission?.zones?.find(z => String(z.zoneId) === String(localSelection.zoneId))?.name || "지정 구역 확인 중..."}</p>
            <p style={{ margin: '8px 0' }}><strong>🤖 매핑된 로봇 :</strong> {localSelection.robotId || "배정된 로봇 정보 없음"}</p>
          </div>

          <div style={{ display: 'flex', gap: '20px', justifyContent: 'center' }}>
            <button className="back_btn" style={{ backgroundColor: '#2563eb', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '4px', cursor: 'pointer' }} onClick={() => navigate('/')}>
              메인 화면으로 가기
            </button>
            <button className="back_btn" style={{ backgroundColor: '#ef4444', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '4px', cursor: 'pointer' }} onClick={releaseSelectionHandler}>
              🚫 관제 종료 및 배정 취소
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export default MissionRobotSelect;