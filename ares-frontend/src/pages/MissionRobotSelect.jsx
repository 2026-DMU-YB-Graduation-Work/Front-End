import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './MissionRobotSelect.css';

function MissionRobotSelect({ setSelection }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [localSelection, setLocalSelection] = useState({ missionId: null, zoneId:null, robotId: null });

  const missions = [
    { id: 'M001', 
      text: '[서울특별시 구로구 고척동] 내부 화재발생',
      zones:[
        {zoneId : 'Z001', name:'A구역 지하 1층 주차장', operator: null},
        {zoneId : 'Z002', name:'B구역 고척돔 내부 1번 입구', operator: null},
        {zoneId : 'Z003', name:'C구역 외곽 북문 진입로', operator: null}
      ]
    },
    { id: 'M002', 
      text: '[서울특별시 송파구 잠실동] 잠실역 근처 붕괴사고 발생',
      zones:[
        { zoneId: 'Z004', name: '1번 출구 지하 상가 계단', operator: null },
        { zoneId: 'Z005', name: '역내 대합실 환기구 구역', operator: null }
      ]
    }
  ];

  const robots = [
    { id: 'R-ARES-01', name: 'ARES-01', status: 'Standby' },
    { id: 'R-ARES-02', name: 'ARES-02', status: 'Standby' },
  ];

  const selectedMission = missions.find(m => m.id === localSelection.missionId);

  const selectHandler = (key, value) => {
    const updated = { ...localSelection, [key]: value };
    setLocalSelection(updated);
    if (key === 'missionId'){
        setStep(2);
    }else if(key === 'zoneId'){
        setStep(3);
    } else{
        setSelection(updated);
        alert("미션, 구역 및 투입 로봇 배정이 완료되었습니다!")
        navigate('/');
    }
  };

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
            {missions.map((m) => (
              <div key={m.id} className="item_card mission_card" onClick={() => selectHandler('missionId', m.id)}>
                <span className="mission_tag">Mission</span>
                <h3 className="card_title">{m.text}</h3>
                <span className="action_label">선택하기</span>
              </div>
            ))}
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
                    {isTaken ? `배정 불가 (${z.operator})` : '선택하기'}
                  </span>
                </div>
              );
            })}
          
          </div>
          <button className="back_btn" onClick={() => setStep(1)}>이전 단계로</button>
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
          <button className="back_btn" onClick={() => setStep(2)}>이전 단계로</button>
        </section>
      )}
    </div>
  );
}

export default MissionRobotSelect;