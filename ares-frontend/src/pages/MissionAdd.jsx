import React, { useState } from 'react';
import './MissionAdd.css';

function MissionAdd() {
    const [missionText, setMissionText] = useState("");
    const [missions, setMissions] = useState([
        { id: 1, text: "구로구, 고척돔 내부 화재발생", date: "2026. 05. 08" },
        { id: 2, text: "송파구, 잠실역 근처 붕괴사고 발생", date: "2026. 05. 08" }
    ]);

    // 미션 등록
    const addMissionHandler = (e) => {
        e.preventDefault();
        if (!missionText.trim()) return alert("미션 내용을 입력해주세요.");

        const newMission = {
            id: Date.now(),
            text: missionText,
            date: new Date().toLocaleDateString()
        };

        setMissions([newMission, ...missions]); 
        setMissionText(""); 
    };

    // 미션 삭제
    const deleteMission = (id) => {
        if(window.confirm("이 미션을 삭제하시겠습니까?")) {
            setMissions(missions.filter(m => m.id !== id));
        }
    };

    return (
        <div className="mission_container">
            <div className="mission_header">
                <h2>미션 등록 및 관리</h2>
                <p>새로운 미션을 할당하고 현재 진행 중인 미션을 확인하세요.</p>
            </div>

            <div className="mission_input_section">
                <form onSubmit={addMissionHandler} className="mission_form">
                    <input 
                        type="text" 
                        value={missionText}
                        onChange={(e) => setMissionText(e.target.value)}
                        placeholder="미션 내용을 입력하세요."
                        className="mission_input"
                    />
                    <button type="submit" className="mission_add_btn">등록</button>
                </form>
            </div>

            <div className="mission_list">
                <h3>현재 미션 목록 <span className="mission_count">{missions.length}</span></h3>
                <div className="mission_grid">
                    {missions.length > 0 ? (
                        missions.map((mission) => (
                            <div key={mission.id} className="mission_card">
                                <div className="card_header">
                                    <span className="mission_date">{mission.date}</span>
                                    <button onClick={() => deleteMission(mission.id)} className="delete_btn">×</button>
                                </div>
                                <p className="card_text">{mission.text}</p>
                                <div className="card_footer">
                                    <span className="status_badge">진행 대기</span>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="no_mission">등록된 미션이 없습니다.</div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default MissionAdd;