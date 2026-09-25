import React, { useState, useEffect } from 'react';
import WebBackground from '../components/WebBackground';

// ─── 공통 스타일 ──────────────────────────────────────────
const PANEL = 'rounded-2xl border border-mint/25 bg-ares-panel backdrop-blur-[10px] shadow-[0_12px_32px_rgba(0,0,0,0.45)]';

function RobotAdd() {
    const [robotKey, setRobotKey] = useState("");
    const [robots, setRobots] = useState([]);

    const API_BASE_URL = "http://localhost:8086/api/robots";

    // ─── 로직은 기존 코드와 동일 ───
    useEffect(() => {
        fetchRobots();
    }, []);

    const getAuthHeader = () => {
        const token = localStorage.getItem("token");
        return token ? { "Authorization": `Bearer ${token}` } : {};
    };

    const fetchRobots = () => {
        fetch(API_BASE_URL, {
            method: "GET",
            headers: {
                ...getAuthHeader()
            }
        })
        .then(res => {
            if (!res.ok) throw new Error(`HTTP 에러! 상태코드: ${res.status}`);
            return res.json();
        })
        .then(data => setRobots(data))
        .catch(err => console.error("로봇 목록 로드 실패:", err));
    };

    // 로봇 등록
    const addRobotHandler = (e) => {
        e.preventDefault();
        if (!robotKey.trim()) return alert("로봇 고유 Key를 입력해주세요.");

        fetch(API_BASE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeader()
            },
            body: JSON.stringify({ robotKey: robotKey })
        })
        .then(async res => {
            if (res.ok) {
                const newRobot = await res.json();
                setRobots([newRobot, ...robots]); // 새 로봇 추가
                setRobotKey("");
            } else {
                const errorMsg = await res.text();
                alert(errorMsg || "등록 실패");
            }
        })
        .catch(err => console.error("로봇 등록 에러:", err));
    };

    // 로봇 삭제
    const deleteRobot = (id) => {
        if (window.confirm("이 로봇을 목록에서 제거하시겠습니까?")) {
            fetch(`${API_BASE_URL}/${id}`, {
                method: 'DELETE',
                headers: {
                    ...getAuthHeader()
                }
            })
            .then(res => {
                if (res.ok) {
                    setRobots(robots.filter(robot => robot.id !== id));
                    alert("로봇이 성공적으로 제거되었습니다.");
                } else {
                    alert("삭제에 실패했습니다.");
                }
            })
            .catch(err => console.error("로봇 삭제 에러:", err));
        }
    };

    return (
        <div className="relative min-h-[calc(100vh-80px)] overflow-hidden bg-ares-bg px-5 pb-24 pt-10">
            <WebBackground />

            {/* 배경 거미줄 위에 콘텐츠를 올리기 위한 래퍼 */}
            <div className="relative z-1 mx-auto max-w-[1000px]">

                {/* ─── 헤더 ─── */}
                <div className="mb-8">
                    <span className="mb-2 inline-flex items-center gap-[7px] font-mono text-[10px] font-medium tracking-[2px] text-mint">
                        <span className="inline-block size-[7px] rounded-full bg-mint shadow-[0_0_8px_rgba(0,215,204,0.7)] animate-heartbeat" />
                        ROBOT REGISTRY
                    </span>
                    <h2 className="mb-2 text-2xl font-extrabold tracking-[-0.2px] text-ares-text">로봇 관리 및 등록</h2>
                    <p className="font-mono text-[13px] text-ares-text/60">
                        <span className="mr-1 text-mint">&gt;</span> 시스템에 새로운 로봇을 등록하고 실시간 연결 상태를 모니터링하세요
                        <span className="text-mint animate-blink">_</span>
                    </p>
                </div>

                {/* ─── 로봇 등록 ─── */}
                <div className={`${PANEL} relative overflow-hidden p-7`}>
                    <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />

                    <form onSubmit={addRobotHandler} className="flex flex-wrap items-center gap-3">
                        <label className="w-full font-mono text-xs font-bold tracking-[0.5px] text-ares-text/60">
                            로봇 고유 식별 번호 (Robot Key)
                        </label>
                        <input
                            type="text"
                            value={robotKey}
                            onChange={(e) => setRobotKey(e.target.value)}
                            placeholder="예: ARES-001"
                            className="h-12 flex-1 rounded-[10px] border border-white/15 bg-white/5 px-4 font-mono text-base text-ares-text outline-none transition-all duration-200 placeholder:text-ares-text/35 focus:border-mint focus:shadow-[0_0_0_3px_rgba(0,215,204,0.15)]"
                        />
                        <button
                            type="submit"
                            className="flex h-12 cursor-pointer items-center rounded-[10px] bg-mint px-6 font-mono text-sm font-bold uppercase tracking-[1.5px] text-white transition-colors duration-200 hover:bg-mint-hover"
                        >
                            로봇 등록
                        </button>
                    </form>
                </div>

                {/* ─── 로봇 목록 ─── */}
                <div className="mt-9">
                    <h3 className="mb-5 text-[15px] font-semibold text-ares-text">
                        등록된 로봇 현황 <span className="ml-1 font-mono text-mint">{robots.length}</span>
                    </h3>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-5">
                        {robots.length > 0 ? (
                            robots.map((robot) => {
                                const isOnline = robot.status === '온라인';
                                return (
                                    <div
                                        key={robot.id}
                                        className={`relative rounded-2xl border bg-ares-panel p-5 backdrop-blur-[10px] transition-all duration-200 hover:-translate-y-0.5 ${
                                            isOnline ? 'border-mint/30 hover:border-mint/60' : 'border-white/8 hover:border-white/20'
                                        }`}
                                    >
                                        <div className="mb-3 flex items-center justify-between">
                                            <span className="font-mono text-xs text-ares-text/40"># {robot.id}</span>
                                            <span
                                                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-extrabold ${
                                                    isOnline
                                                        ? 'border-safe/40 bg-safe/12 text-safe'
                                                        : 'border-danger/40 bg-danger/12 text-danger'
                                                }`}
                                            >
                                                <span
                                                    className={`inline-block size-1.5 rounded-full ${
                                                        isOnline ? 'bg-safe shadow-[0_0_6px_rgba(52,211,153,0.8)] animate-heartbeat' : 'bg-danger'
                                                    }`}
                                                />
                                                {robot.status}
                                            </span>
                                        </div>

                                        <h4 className="mb-4 font-mono text-lg font-extrabold tracking-[1px] text-ares-text">
                                            {robot.robot_key}
                                        </h4>

                                        <p className="my-1 text-[13px] text-ares-text/60">
                                            <strong className="font-semibold text-ares-text/80">최근 통신:</strong>{' '}
                                            <span className="font-mono">{robot.last_seen_at}</span>
                                        </p>

                                        <div className="mt-5 flex gap-2.5">
                                            <button
                                                className="flex-1 cursor-pointer rounded-md border border-white/10 bg-white/4 p-2 text-xs font-bold text-ares-text/60 transition-colors duration-150 hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                                                onClick={() => deleteRobot(robot.id)}
                                            >
                                                삭제
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="col-span-full rounded-2xl border border-dashed border-white/10 py-12 text-center font-mono text-sm text-ares-text/40">
                                등록된 로봇이 없습니다.
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default RobotAdd;