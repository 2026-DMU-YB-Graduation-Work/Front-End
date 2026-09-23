import React, { useCallback, useEffect, useState } from 'react';
import './RobotAdd.css'; 
import { API_URL } from '../config';

const API_BASE_URL = `${API_URL}/robots`;

function RobotAdd() {
    const [robotKey, setRobotKey] = useState("");
    const [videoUrl, setVideoUrl] = useState("");
    const [robots, setRobots] = useState([]); 
    const [errorMessage, setErrorMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const [editingRobotKey, setEditingRobotKey] = useState("");
    const [editingVideoUrl, setEditingVideoUrl] = useState("");

    const getAuthHeader = useCallback(() => {
        const token = localStorage.getItem("token");
        return token ? { "Authorization": `Bearer ${token}` } : {};
    }, []);

    const fetchRobots = useCallback(async () => {
      try {
        const res = await fetch(API_BASE_URL, {
            method: "GET",
            headers: {
                ...getAuthHeader()
            }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setRobots(await res.json());
        setErrorMessage("");
      } catch (error) {
        console.error("로봇 목록 로드 실패:", error);
        setErrorMessage("로봇 목록을 불러오지 못했습니다. 서버 연결을 확인해주세요.");
      }
    }, [getAuthHeader]);

    useEffect(() => {
        fetchRobots();
        const interval = window.setInterval(fetchRobots, 5000);
        return () => window.clearInterval(interval);
    }, [fetchRobots]);

    // 로봇 등록 
    const addRobotHandler = async (e) => {
        e.preventDefault();
        if (busy) return;
        if (!robotKey.trim() || !videoUrl.trim()) return alert("로봇 Key와 영상 URL을 입력해주세요.");
        setBusy(true);
        setErrorMessage("");
        try {
          const res = await fetch(API_BASE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeader()
            },
            body: JSON.stringify({ robotKey, videoUrl })
          });
          if (res.ok) {
                const newRobot = await res.json();
                setRobots(prev => [newRobot, ...prev]); // 새 로봇 추가
                setRobotKey(""); 
                setVideoUrl("");
          } else {
                const errorMsg = await res.text();
                setErrorMessage(errorMsg || "로봇 등록에 실패했습니다.");
          }
        } catch (error) {
          console.error("로봇 등록 에러:", error);
          setErrorMessage("서버 연결 문제로 로봇을 등록하지 못했습니다.");
        } finally {
          setBusy(false);
        }
    };

    const startVideoUrlEdit = (robot) => {
        setEditingRobotKey(robot.robot_key);
        setEditingVideoUrl(robot.video_url || "");
        setErrorMessage("");
    };

    const cancelVideoUrlEdit = () => {
        setEditingRobotKey("");
        setEditingVideoUrl("");
    };

    const updateVideoUrl = async (robotKey) => {
        if (busy) return;
        if (!editingVideoUrl.trim()) {
            setErrorMessage("Jetson Nano 분석 영상 주소를 입력해주세요.");
            return;
        }
        setBusy(true);
        setErrorMessage("");
        try {
            const res = await fetch(
                `${API_BASE_URL}/${encodeURIComponent(robotKey)}/video`,
                {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        ...getAuthHeader()
                    },
                    body: JSON.stringify({ videoUrl: editingVideoUrl })
                }
            );
            if (!res.ok) {
                const message = await res.text();
                setErrorMessage(message || "분석 영상 주소 수정에 실패했습니다.");
                return;
            }
            const updatedRobot = await res.json();
            setRobots(prev => prev.map(robot => (
                robot.robot_key === updatedRobot.robot_key ? updatedRobot : robot
            )));
            cancelVideoUrlEdit();
        } catch (error) {
            console.error("분석 영상 주소 수정 에러:", error);
            setErrorMessage("서버 연결 문제로 분석 영상 주소를 수정하지 못했습니다.");
        } finally {
            setBusy(false);
        }
    };

    // 로봇 삭제
    const deleteRobot = async (id) => {
        if (!busy && window.confirm("이 로봇을 목록에서 제거하시겠습니까?")) {
          setBusy(true);
          setErrorMessage("");
          try {
            const res = await fetch(`${API_BASE_URL}/${id}`, {
                method: 'DELETE',
                headers: {
                    ...getAuthHeader() 
                }
            });
            if (res.ok) {
                    setRobots(prev => prev.filter(robot => robot.id !== id));
                    alert("로봇이 성공적으로 제거되었습니다.");
            } else {
              const message = await res.text();
              setErrorMessage(message || "로봇 삭제에 실패했습니다.");
            }
          } catch (error) {
            console.error("로봇 삭제 에러:", error);
            setErrorMessage("서버 연결 문제로 로봇을 삭제하지 못했습니다.");
          } finally {
            setBusy(false);
          }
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
                    
                    <label className="robot_label">로봇 고유 식별 번호 (Robot Key)</label>
                    <input 
                        type="text" 
                        value={robotKey}
                        onChange={(e) => setRobotKey(e.target.value)}
                        placeholder="예: ARES-001"
                        className="robot_input"
                    />
                    <label className="robot_label">Jetson Nano 분석 영상 주소</label>
                    <input
                        type="url"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="예: http://192.168.0.31:5001/video_feed"
                        className="robot_input"
                    />
                    
                    <button type="submit" className="robot_add_btn" disabled={busy}>{busy ? "처리 중..." : "로봇 등록"}</button>
                </form>
                {errorMessage && <p className="form_error" role="alert">{errorMessage}</p>}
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
                                    <p className="robot_video_url" title={robot.video_url || ''}>
                                        <strong>분석 영상:</strong> {robot.video_url || '미설정'}
                                    </p>
                                </div>
                                {editingRobotKey === robot.robot_key && (
                                    <div className="video_edit_form">
                                        <label htmlFor={`video-url-${robot.id}`}>Jetson Nano 분석 영상 주소</label>
                                        <input
                                            id={`video-url-${robot.id}`}
                                            type="url"
                                            value={editingVideoUrl}
                                            onChange={(event) => setEditingVideoUrl(event.target.value)}
                                            disabled={busy}
                                        />
                                        <div className="video_edit_actions">
                                            <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => updateVideoUrl(robot.robot_key)}
                                            >
                                                저장
                                            </button>
                                            <button type="button" disabled={busy} onClick={cancelVideoUrlEdit}>
                                                취소
                                            </button>
                                        </div>
                                    </div>
                                )}
                                <div className="robot_actions">
                                    <button
                                        type="button"
                                        className="edit_btn"
                                        disabled={busy}
                                        onClick={() => startVideoUrlEdit(robot)}
                                    >
                                        영상 주소 수정
                                    </button>
                                    <button 
                                        className="remove_btn" 
                                        disabled={busy}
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
