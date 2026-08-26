import { useEffect, useState } from 'react';
import PatientList from '../components/PatientList';
import './Status.css';
import { fetchSurvivors, toPatient } from '../utils/survivors';

function Status ({ missionId, allowAll = false }){
  const [patient, setPatient] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const loadSurvivors = async () => {
      if (!allowAll && !missionId) {
        if (!cancelled) setPatient([]);
        return;
      }
      try {
        const data = await fetchSurvivors(allowAll ? null : missionId);
        if (!cancelled) setPatient(data.map(toPatient));
      } catch (error) {
        console.error('전체 생존자 탐지 목록 조회 실패:', error);
      }
    };

    void loadSurvivors();
    const interval = setInterval(loadSurvivors, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [allowAll, missionId]);
  
  return (
    <div className="status_container">
      <div className="status_header">
        <h2>탐지 인원 현황 및 상대 위치</h2>
        <p>로봇이 탐지한 사람의 상대 좌표와 탐지 정보를 확인합니다.</p>
      </div>
      
      <div className="status_content">
       
        <div className="map_section">
          <div className="map_canvas">
            <div className="map_info_tag">로봇 기준 상대 좌표</div>
            <div style={{ padding: '60px 24px 24px' }}>
              {patient.length === 0 ? (
                <p>탐지된 인원이 없습니다.</p>
              ) : patient.map((item, index) => (
                <p key={item.id ?? `coordinate-${index}`}>탐지 #{item.id ?? index + 1}: X {item.lat}, Y {item.lng}</p>
              ))}
            </div>
          </div>
        </div>

        <div className="list_section">
          <div className="card_header">
            <h3>탐지 인원 목록</h3>
            <span className="count_badge">총 {patient.length}</span>
          </div>
          <div className="victim_scroll">
            <PatientList patient={patient} />
          </div>
        </div>
      </div>
      
    </div>
  );
};

export default Status;
