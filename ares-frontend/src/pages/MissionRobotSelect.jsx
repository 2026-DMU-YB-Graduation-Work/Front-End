import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './MissionRobotSelect.css';

function MissionRobotSelect({ setSelection }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [localSelection, setLocalSelection] = useState({ missionId: null, robotId: null });

  const missions = [
    { id: 'M001', location: '구로구', title: '고척돔 화재 발생' },
    { id: 'M002', location: '송파구', title: '잠실역 붕괴 사고' },
    { id: 'M003', location: '강남구', title: '역삼동 침수 피해' },
  ];

  const robots = [
    { id: 'ARES-TEST', name: 'ARES-01', status: 'Standby' },
    { id: 'ARES-TEST', name: 'ARES-02', status: 'Standby' },
  ];

  const selectHandler = (key, value) => {
    const updated = { ...localSelection, [key]: value };
    setLocalSelection(updated);
    if (key === 'missionId'){
        setStep(2);
    } else{
        setSelection(updated);
        navigate('/');
    }
  };

  return (
    <div className="select_container">
      <div className="step_indicator">
        <span className={step === 1 ? 'active' : ''}>1. 미션 설정</span>
        <span className="arrow">→</span>
        <span className={step === 2 ? 'active' : ''}>2. 로봇 선택</span>
      </div>

      {step === 1 && (
        <section className="mission_section">
          <h2 className="section_title">현장 미션 선택</h2>
          <p className="section_subtitle">상황을 확인하고 지원할 현장을 선택하세요.</p>
          <div className="card_grid">
            {missions.map((m) => (
              <div key={m.id} className="item_card mission_card" onClick={() => selectHandler('missionId', m.id)}>
                <span className="location_tag">{m.location}</span>
                <h3 className="card_title">{m.title}</h3>
                <span className="action_label">선택하기</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {step === 2 && (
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
          <button className="back_btn" onClick={() => setStep(1)}>이전 단계로</button>
        </section>
      )}
    </div>
  );
}

export default MissionRobotSelect;