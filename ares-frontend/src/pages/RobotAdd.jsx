import React, { useState } from 'react';
import './RobotAdd.css'; 

function RobotAdd() {
    const [robotKey, setRobotKey] = useState("");
    
    const [robots, setRobots] = useState([
        { id: 1, robot_key: "ARES-01", status: "온라인", last_seen_at: "2026-05-09 10:30" },
        { id: 2, robot_key: "ARES-02", status: "오프라인", last_seen_at: "2026-05-08 22:15" }
    ]);

    // 로봇 등록 
    const addRobotHandler = (e) => {
        e.preventDefault();
        if (!robotKey.trim()) return alert("로봇 고유 Key를 입력해주세요.");

        // 가짜 데이터
        const newRobot = {
            id: robots.length > 0 ? Math.max(...robots.map(r => r.id)) + 1 : 1,
            robot_key: robotKey,
            status: "온라인",
            last_seen_at: new Date().toLocaleString()
        };

        setRobots([newRobot, ...robots]);
        setRobotKey(""); 
    };

    // 로봇 삭제
    const deleteRobot = (id) => {
        if (window.confirm("이 로봇을 목록에서 제거하시겠습니까?")) {
            setRobots(robots.filter(robot => robot.id !== id));
        }
    };

    return (
        <div className="robot_container">
            <div className="robot_header">
                <h2>로봇 관리 및 등록</h2>
                <p>시스템에 새로운 로봇을 등록하고 실시간 연결 상태를 모니터링하세요.</p>
            </div>

            <div className="robot_input_section">
                <form onSubmit={addRobotHandler} className="robot_form">
                    <div className="input_group">
                        <label>로봇 고유 식별 번호 (Robot Key)</label>
                        <input 
                            type="text" 
                            value={robotKey}
                            onChange={(e) => setRobotKey(e.target.value)}
                            placeholder="예: ARES-003"
                            className="robot_input"
                        />
                    </div>
                    <button type="submit" className="robot_add_btn">신규 로봇 등록</button>
                </form>
            </div>

            <div className="robot_list_section">
                <h3>등록된 로봇 현황 <span className="robot_count">{robots.length}</span></h3>
                <div className="robot_grid">
                    {robots.length > 0 ? (
                        robots.map((robot) => (
                            <div key={robot.id} className="robot_card">
                                <div className="robot_card_top">
                                    <span className="robot_id"># {robot.id}</span>
                                    <span className={`status_indicator ${robot.status === '온라인' ? 'online' : 'offline'}`}>
                                        {robot.status}
                                    </span>
                                </div>
                                <h4 className="robot_key_display">{robot.robot_key}</h4>
                                <div className="robot_info">
                                    <p><strong>최근 통신:</strong> {robot.last_seen_at}</p>
                                </div>
                                <div className="robot_actions">
                                    
                                    <button 
                                        className="remove_btn" 
                                        onClick={() => deleteRobot(robot.id)}
                                    >
                                        삭제
                                    </button>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="no_data">등록된 로봇이 없습니다.</div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default RobotAdd;