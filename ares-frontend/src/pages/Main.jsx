import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import './Main.css';

function Main({ isLive }) {
  const PI_IP = "172.16.101.161"; 
  const streamUrl = `http://${PI_IP}:5000/video_feed`;

  const [selectedVictim, setSelectedVictim] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(timer);
  }, []);

  const victims = [
    { id: 1, name: "부상자 1", lat: "36.55", lng: "56.458", status: "위급", details: "의식 불명, 다량 출혈 발생. 즉시 구조 대기 중." },
    { id: 2, name: "부상자 2", lat: "36.52", lng: "56.460", status: "양호", details: "가벼운 찰과상. 스스로 이동 가능함." },
  ];

  return (
    <main className="main_container">
      <div className="main_wrap">
        
       
        <div className="layout_grid top_section">
          <div className="sideba_area">
            <div className="stats_summary">
              <div className="stat_card">
                <span className="label">Total 전체</span>
                <span className="value">30</span>
              </div>
              <div className="stat_card">
                <span className="label">Emergency 위급</span>
                <span className="value text_red">7</span>
              </div>
              <div className="stat_card">
                <span className="label">Caution 주의</span>
                <span className="value text_orange">13</span>
              </div>
              <div className="stat_card">
                <span className="label">Normal 양호</span>
                <span className="value text_green">10</span>
              </div>
            </div>
            
            <div className="box_card distribution_panel">
              <p className="label">State distribution 상태 분포</p>
              <div className="ratio_item">
                <span><i className="dot bg_red"></i> 위급</span> <strong>23.3%</strong>
              </div>
              <div className="ratio_item">
                <span><i className="dot bg_orange"></i> 주의</span> <strong>43.3%</strong>
              </div>
              <div className="ratio_item">
                <span><i className="dot bg_green"></i> 양호</span> <strong>33.3%</strong>
              </div>
            </div>
          </div>

          <div className="box_card map_panel">
            
            <span className="placeholder_text">지도 영역</span>
          </div>
        </div>  

        
        <div className="layout_grid mid_section">
          <div className="box_card stream_area">
            <Link to="/monitoring" className="stream_header_link">
              <div className="stream_header">
                <span className="link_text">실시간 모니터링 바로가기 〉</span>
                <span className={`status_text ${isLive ? "active" : "standby"}`}>
                  ● {isLive ? "연결됨 (YOLOv8 Active)" : "연결 대기 중"}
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
              {victims.map(v => (
                <div className="victim_row" key={v.id} onClick={() => setSelectedVictim(v)}>
                  <div className="info">
                    <p className="name">{v.name}</p>
                    <p className="coords">위도: {v.lat}, 경도: {v.lng}</p>
                  </div>
                  <span className={`status_badge ${v.status === '위급' ? 'danger' : 'safe'}`}>{v.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        
        <div className="box_card log_area">
          <h3 className="section_title">최근 상황 로그</h3>
          <div className="log_list">
            <div className="log_row">
              <span><i className="dot bg_blue"></i> 위급 환자 1명 추가</span>
              <span className="log_time">오후 12:59:02</span>
            </div>
            <div className="log_row">
              <span><i className="dot bg_yellow"></i> 배터리 이상</span>
              <span className="log_time">오후 12:59:02</span>
            </div>
            <div className="log_row">
              <span><i className="dot bg_blue"></i> {isLive ? "로봇 실시간 관제 중 (YOLOv8)" : "로봇 연결 대기 중"}</span>
              <span className="log_time">{currentTime}</span>
            </div>
          </div>
        </div>

      </div>
    </main>
  );
}

export default Main;