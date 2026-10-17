import React, { useCallback, useEffect, useState } from 'react';
import { API_URL } from '../config';
import WebBackground from '../components/WebBackground';

const API_BASE_URL = `${API_URL}/robots`;

// ─── 공통 스타일 ──────────────────────────────────────────
const PANEL = 'rounded-2xl border border-mint/25 bg-ares-panel backdrop-blur-[10px] shadow-[0_12px_32px_rgba(0,0,0,0.45)]';
const LABEL = 'font-mono text-xs font-bold tracking-[0.5px] text-ares-text/60';
const FIELD =
    'h-12 w-full rounded-[10px] border border-white/15 bg-white/5 px-4 font-mono text-sm text-ares-text outline-none transition-all duration-200 placeholder:text-ares-text/35 focus:border-mint focus:shadow-[0_0_0_3px_rgba(0,215,204,0.15)] disabled:opacity-50';
const MINI_BTN = 'flex-1 cursor-pointer rounded-md border p-2 text-xs font-bold transition-colors duration-150 disabled:cursor-wait disabled:opacity-50';

function RobotAdd() {
    const [robotKey, setRobotKey] = useState("");
    const [videoUrl, setVideoUrl] = useState("");
    const [robots, setRobots] = useState([]);
    const [errorMessage, setErrorMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const [editingRobotKey, setEditingRobotKey] = useState("");
    const [editingVideoUrl, setEditingVideoUrl] = useState("");

    // ─── 로직은 main 코드와 동일 ───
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
            setErrorMessage("Raspberry Pi 분석 영상 주소를 입력해주세요.");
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
                        <span className="mr-1 text-mint">&gt;</span> 시스템에 새로운 로봇을 등록하고 실시간 연결 상태를 모니터링하세요.
                        <span className="text-mint animate-blink">_</span>
                    </p>
                </div>

                {/* ─── 로봇 등록 ─── */}
                <div className={`${PANEL} relative overflow-hidden p-7`}>
                    <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />

                    <form onSubmit={addRobotHandler} className="grid gap-4 md:grid-cols-[1fr_1.4fr_auto] md:items-end">
                        <div className="flex flex-col gap-1.5">
                            <label className={LABEL}>로봇 고유 식별 번호 (Robot Key)</label>
                            <input
                                type="text"
                                value={robotKey}
                                onChange={(e) => setRobotKey(e.target.value)}
                                placeholder="예: ARES-001"
                                className={FIELD}
                            />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <label className={LABEL}>Raspberry Pi 분석 영상 주소</label>
                            <input
                                type="url"
                                value={videoUrl}
                                onChange={(e) => setVideoUrl(e.target.value)}
                                placeholder="예: http://192.168.0.21:5000/video_feed"
                                className={FIELD}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={busy}
                            className="flex h-12 cursor-pointer items-center justify-center whitespace-nowrap rounded-[10px] bg-mint px-6 font-mono text-sm font-bold uppercase tracking-[1.5px] text-white transition-colors duration-200 hover:bg-mint-hover disabled:cursor-wait disabled:opacity-60"
                        >
                            {busy ? "처리 중..." : "로봇 등록"}
                        </button>
                    </form>
                    {errorMessage && (
                        <p className="mt-4 rounded-lg border border-danger/40 bg-danger/10 px-4 py-2.5 font-mono text-xs text-danger" role="alert">
                            {errorMessage}
                        </p>
                    )}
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
                                const isEditing = editingRobotKey === robot.robot_key;
                                return (
                                    <div
                                        key={robot.id}
                                        className={`relative flex flex-col rounded-2xl border bg-ares-panel p-5 backdrop-blur-[10px] transition-all duration-200 hover:-translate-y-0.5 ${
                                            isEditing
                                                ? 'border-mint shadow-[0_0_24px_rgba(0,215,204,0.12)]'
                                                : isOnline ? 'border-mint/30 hover:border-mint/60' : 'border-white/8 hover:border-white/20'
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

                                        <div className="flex flex-col gap-1.5 text-[13px] text-ares-text/60">
                                            <p>
                                                <strong className="font-semibold text-ares-text/80">최근 통신:</strong>{' '}
                                                <span className="font-mono">{robot.last_seen_at}</span>
                                            </p>
                                            <p className="truncate" title={robot.video_url || ''}>
                                                <strong className="font-semibold text-ares-text/80">분석 영상:</strong>{' '}
                                                <span className={`font-mono ${robot.video_url ? '' : 'text-warning'}`}>
                                                    {robot.video_url || '미설정'}
                                                </span>
                                            </p>
                                        </div>

                                        {isEditing && (
                                            <div className="mt-4 flex flex-col gap-1.5 border-t border-white/8 pt-4">
                                                <label htmlFor={`video-url-${robot.id}`} className={LABEL}>
                                                    Raspberry Pi 분석 영상 주소
                                                </label>
                                                <input
                                                    id={`video-url-${robot.id}`}
                                                    type="url"
                                                    value={editingVideoUrl}
                                                    onChange={(event) => setEditingVideoUrl(event.target.value)}
                                                    disabled={busy}
                                                    className={`${FIELD} h-10`}
                                                />
                                                <div className="mt-1 flex gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() => updateVideoUrl(robot.robot_key)}
                                                        className={`${MINI_BTN} border-mint/40 bg-mint/14 text-mint hover:bg-mint/24`}
                                                    >
                                                        저장
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={cancelVideoUrlEdit}
                                                        className={`${MINI_BTN} border-white/10 bg-white/4 text-ares-text/60 hover:bg-white/8`}
                                                    >
                                                        취소
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        <div className="mt-5 flex gap-2.5">
                                            <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => startVideoUrlEdit(robot)}
                                                className={`${MINI_BTN} border-mint/30 bg-mint/6 text-mint hover:bg-mint/14`}
                                            >
                                                영상 주소 수정
                                            </button>
                                            <button
                                                disabled={busy}
                                                onClick={() => deleteRobot(robot.id)}
                                                className={`${MINI_BTN} border-white/10 bg-white/4 text-ares-text/60 hover:border-danger/40 hover:bg-danger/10 hover:text-danger`}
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