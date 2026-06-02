import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import './Main.css';
import PatientList from '../components/PatientList';
import { useMissions } from '../context/MissionContext';

function Main({ isLive, selection, user }) {
  const PI_IP = "172.16.101.161"; 
  const streamUrl = `http://${PI_IP}:5000/video_feed`;

  const [selectedVictim, setSelectedVictim] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());

  const { missions } = useMissions();

  const currentMission = missions.find(m => m.id === selection.missionId || m.id === Number(selection.missionId));
  const currentZone = currentMission?.zones?.find(z => z.zoneId === selection.zoneId || z.zoneId === Number(selection.zoneId));

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(timer);

    
  }, []);


  const [patient, setPatient] = useState(()=>{
    const patientSave = localStorage.getItem('ares_patients');
    return patientSave ? JSON.parse(patientSave) : [
      { id: 1, name: "부상자 1", lat: "36.55", lng: "56.458", status: "위급", details: "의식 불명, 다량 출혈 발생. 즉시 구조 대기 중." },
      { id: 2, name: "부상자 2", lat: "36.52", lng: "56.460", status: "양호", details: "가벼운 찰과상. 스스로 이동 가능함." },
    ];
  });

  const [logs, setLogs] = useState(()=>{
    const logSave = localStorage.getItem("ares_log");
    return logSave ? JSON.parse(logSave) : [];
  })

  useEffect(()=>{
    localStorage.setItem('ares_patients', JSON.stringify(patient));
    localStorage.setItem('ares_logs', JSON.stringify(logs));

  },[patient, logs]);

  const totalCount = patient.length;
  const emergencyCount = patient.filter(p => p.status === "위급").length;
  const cautionCount = patient.filter(p => p.status === "주의").length;
  const normalCount = patient.filter(p => p.status == "양호").length;

  useEffect(()=>{
    //실시간 환자 발생 시뮬레이션
    let simulation;
    if(isLive){
      simulation=setInterval(()=>{
        const status = ["위급","주의","양호"];
        const randomStatus = status[Math.floor(Math.random() * status.length)];
        const newId = Date.now();

        setPatient(prev => {
          const newPatient = {
            id : newId,
            name : `부상자 ${prev.length + 1}`, 
            lat : (36.5 + Math.random() * 0.1).toFixed(3),
            lng : (56.4 + Math.random() * 0.1).toFixed(3),
            status : randomStatus,
          };
          return [newPatient, ...prev];
        })
        setLogs(prev => [{
          id : newId,
          message : `신규 인원 발견 : ${randomStatus} 환자`,
          time : new Date().toLocaleString(),
          type : randomStatus === "위급" ? "red" : "blue"
        }, ...prev].slice(0,5));
      }, 7000);
    }
    return()=>{
      if(simulation) clearInterval(simulation);
    };
  },[isLive, patient.length]);
  
  
  

 

  return (
    <main className="main_container">
      <div className="main_wrap">
        
        {/* 미션 배너 */}
        <div className="mission_info_banner">
          <div className="mission_meta">
            <span className="mission_label">CURRENT MISSION</span>
            <h1 className="mission_title">
              {currentMission ? currentMission.text : "미션 정보 없음"}
            </h1>
          </div>
          <div className="mission_stats">
            <div className="info_item">
              <span className="info_label">OPERATOR</span>
              <span className="info_value">{user}</span>
            </div>
            <div className="info_item">
              <span className="info_label">ASSIGNED ZONE</span>
              <span className="info_value text_green" style={{ color: '#22c55e', fontWeight: '700' }}>
                {currentZone ? currentZone.name : "구역 정보 없음"}
              </span>
            </div>
            <div className="info_item">
              <span className="info_label">ROBOT ID</span>
              <span className="info_value text_blue">{selection.robotId}</span>
            </div>
            <div className="info_item">
              <span className="info_label">SYSTEM TIME</span>
              <span className="info_value">{currentTime}</span>
            </div>
          </div>
          <div className="mission_btn_group">
            <button className="mission_btn mission_btn_pause">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                <rect x="5" y="3" width="4" height="18" rx="1"/>
                <rect x="15" y="3" width="4" height="18" rx="1"/>
              </svg>
              구역 탐색 중단
            </button>
            <button className="mission_btn mission_btn_end">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              구역 탐색 종료
            </button>
          </div>
          
        </div>
       
        <div className="layout_grid top_section">
          <div className="sideba_area">
            <div className="stats_summary">
              <div className="stat_card">
                <span className="label">Total 전체</span>
                <span className="value">{totalCount}</span>
              </div>
              <div className="stat_card">
                <span className="label">Emergency 위급</span>
                <span className="value text_red">{emergencyCount}</span>
              </div>
              <div className="stat_card">
                <span className="label">Caution 주의</span>
                <span className="value text_orange">{cautionCount}</span>
              </div>
              <div className="stat_card">
                <span className="label">Normal 양호</span>
                <span className="value text_green">{normalCount}</span>
              </div>
            </div>
            
            <div className="box_card distribution_panel">
              <p className="label">State distribution 상태 분포</p>
              <div className="ratio_item">
                <span><i className="dot bg_red"></i> 위급</span> 
                <strong>{totalCount > 0 ?((emergencyCount/totalCount)*100).toFixed(1) : 0}%</strong>
              </div>
              <div className="ratio_item">
                <span><i className="dot bg_orange"></i> 주의</span> 
                <strong>{totalCount > 0 ?((cautionCount/totalCount)*100).toFixed(1) : 0}%</strong>
              </div>
              <div className="ratio_item">
                <span><i className="dot bg_green"></i> 양호</span> 
                <strong>{totalCount > 0 ?((normalCount/totalCount)*100).toFixed(1) : 0}%</strong>
              </div>
            </div>
          </div>

          <div className="box_card map_panel">
              <iframe
                title="tactical-map"
                src="https://www.openstreetmap.org/export/embed.html?bbox=126.970,37.560,126.985,37.575&layer=mapnik&marker=37.5665,126.9780"
                className="map_iframe"
                allowFullScreen
                loading="lazy"
              />
          </div>
        </div>  

        
        <div className="layout_grid mid_section">
          <div className="box_card stream_area">
            <Link to="/monitoring" className="stream_header_link">
              <div className="stream_header">
                <span className="link_text">실시간 모니터링 바로가기 〉</span>
                <span className={`status_text ${isLive ? "active" : "standby"}`}>
                  ● {isLive ? "연결됨 (YOLOv8 Active)" : "카메라 연결 대기 중"}
                </span>
              </div>
            </Link>
            <div className="stream_display">
              {isLive ? (
                <img src={streamUrl} alt="ARES Stream" className="live_feed" />
              ) : (
                <span className="placeholder_text">관제 페이지에서 모니터링을 시작해주세요.</span>
              )}
            </div>
          </div>

          <div className="box_card list_area">
            <h3 className="section_title">인명파악 현황</h3>
            <div className="victim_scroll">
              <PatientList patient={patient} />
            </div>
            
          </div>
        </div>

        
        <div className="box_card log_area">
          <h3 className="section_title">최근 상황 로그</h3>
          <div className="log_list">
            {logs.length > 0 ? logs.map(log => (
              <div className="log_row">
                <span><i className={ `dot bg_${log.type}`}></i>{log.message}</span>
                <span className='log_time'>{log.time}</span>
              </div>
            )) : (
              <div className="log_row">
                <span><i className='dot bg_blue'></i>
                  {isLive ? "서버 연결됨" : "로봇 연결 대기중"}
                </span>
                <span className='log_time'>{currentTime}</span>
              </div>
            )}
            
          </div>
        </div>

      </div>
    </main>
  );
}

export default Main;