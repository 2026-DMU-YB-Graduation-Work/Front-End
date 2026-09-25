import { useEffect, useState } from 'react';
import PatientList from '../components/PatientList';
import TerrainScan3D from '../components/TerrainScan3D';
import './Status.css';

function Status (){
  const [patient, setPatient] = useState([]);

  const [robots, setRobots] = useState([
    { id: 'RB-01', color: '#e0355a', heading: 0, path: [] },
  ]);

  useEffect(()=>{
    const patientSave = localStorage.getItem('ares_patients');
    if(patientSave){
      setPatient(JSON.parse(patientSave));
    }
    const robotsSave = localStorage.getItem('ares_robots');
    if(robotsSave){
      setRobots(JSON.parse(robotsSave));
    }
  },[]);
  
  return (
    <div className="status_container">
      <div className="status_header">
        <h2>부상자 현황 및 실시간 위치</h2>
        <p>로봇이 탐색한 구역 내 부상자 좌표와 상태를 확인합니다.</p> 
      </div>
      
      <div className="status_content">
       
        <div className="map_section">
          <div className="map_canvas">
            <div className="map_info_tag">부상자 현황</div>
            <TerrainScan3D
              pathPointsMM={robots[0]?.path || []}
              headingDeg={robots[0]?.heading || 0}
              accentColor="#e0355a"
              bgColor="#faf9fb"
              unexploredColor="#e5e0e8"
              showSilhouettes={false}
            />
          </div>
        </div>

        
        <div className="list_section">
          <div className="card_header">
            <h3>부상자 명단</h3>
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