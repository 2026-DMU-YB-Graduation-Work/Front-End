import React, { useState } from 'react';
import { REGION_DATA } from '../context/RegionData';
import { useMissions } from '../context/MissionContext';
import WebBackground from '../components/WebBackground';

// ─── 공통 스타일 ──────────────────────────────────────────
const PANEL = 'rounded-2xl border border-mint/25 bg-ares-panel backdrop-blur-[10px] shadow-[0_12px_32px_rgba(0,0,0,0.45)]';

const FIELD =
    'rounded-[10px] border border-white/15 bg-white/5 px-4 py-3.5 text-[15px] text-ares-text outline-none transition-all duration-200 placeholder:text-ares-text/35 focus:border-mint focus:shadow-[0_0_0_3px_rgba(0,215,204,0.15)]';

const SELECT =
    `${FIELD} flex-1 cursor-pointer appearance-none disabled:cursor-not-allowed disabled:border-white/5 disabled:text-ares-text/30 [&>option]:bg-[#18181C] [&>option]:text-ares-text`;

const MINI_BTN = 'cursor-pointer rounded-md border px-2.5 py-1 text-xs font-bold transition-colors duration-150 disabled:cursor-wait disabled:opacity-50';

const TAB = 'relative -mb-px cursor-pointer border-b-2 px-5 py-2.5 font-mono text-sm font-semibold tracking-[0.5px] transition-colors duration-200';

const ZONE_STATUS = {
    COMPLETED: { label: '완료', cls: 'border-safe/40 bg-safe/12 text-safe' },
    RUNNING: { label: '진행중', cls: 'border-mint/40 bg-mint/12 text-mint' },
    ABORTED: { label: '중단', cls: 'border-warning/40 bg-warning/12 text-warning' },
};

function MissionAdd() {
    const [missionText, setMissionText] = useState("");

    const [selectSido, setSelectSido] = useState("");
    const [selectGunGu, setSelectGunGu] = useState("");
    const [selectDong, setSelectDong] = useState("");
    const [selectedMissionId, setSelectedMissionId] = useState(null);
    const [selectedCompletedMission, setSelectedCompletedMission] = useState(null);
    const [activeTab, setActiveTab] = useState("ACTIVE");
    const [busy, setBusy] = useState(false);

    const { missions, addMission, deleteMission, addZoneToMission, deleteZoneFromMission, completeMission } = useMissions();

    const activeMissions = missions ? missions.filter(m => m.status !== "COMPLETED") : [];
    const completedMissions = missions ? missions.filter(m => m.status === "COMPLETED") : [];

    // ─── 로직은 main 코드와 동일 ───
    const sidoChangeHandler = (e) => {
        setSelectSido(e.target.value);
        setSelectGunGu("");
        setSelectDong("");
    };

    const gunguChangeHandler = (e) => {
        setSelectGunGu(e.target.value);
        setSelectDong("");
    };

    const addMissionHandler = async (e) => {
        e.preventDefault();

        if (!selectSido || !selectGunGu || !selectDong) {
            return alert("지역(시/도, 구/군, 동)을 모두 선택해주세요.");
        }
        if (!missionText.trim()) return alert("사고 종류 및 상세 내용을 입력해주세요.");

        const missionData = {
            sido: selectSido,
            sigungu: selectGunGu,
            dong: selectDong,
            description: missionText
        };

        setBusy(true);
        try {
            await addMission(missionData);
            setMissionText("");
            setSelectSido("");
            setSelectGunGu("");
            setSelectDong("");
        } catch {
            // 입력값은 유지해 재로그인 후 다시 등록할 수 있게 합니다.
        } finally {
            setBusy(false);
        }
    };

    const deleteMissionHandler = async (id, e) => {
        e.stopPropagation();
        if (!busy && window.confirm("이 미션을 삭제하시겠습니까?")) {
            setBusy(true);
            try {
                await deleteMission(id);
                if (selectedMissionId === id) setSelectedMissionId(null);
                if (selectedCompletedMission?.id === id) setSelectedCompletedMission(null);
            } catch {
                // 오류 메시지는 context에서 표시합니다.
            } finally {
                setBusy(false);
            }
        }
    };

    const completeMissionHandler = async (id, e) => {
        e.stopPropagation();
        if (!busy && window.confirm("미션을 끝내시겠습니까?")) {
            setBusy(true);
            try {
                await completeMission(id);
            } catch {
                // 오류 메시지는 context에서 표시합니다.
            } finally {
                setBusy(false);
            }
        }
    };

    const addZoneHandler = async (missionId, zoneName) => {
        if (!zoneName.trim()) return alert("구역 이름을 입력해주세요.");
        await addZoneToMission(Number(missionId), zoneName);
    };

    const cardSelectHandler = (id) => {
        setSelectedMissionId(selectedMissionId === id ? null : id);
    };

    const deleteZoneHandler = async (missionId, zoneId) => {
        if (!busy && window.confirm("이 구역을 삭제하시겠습니까?")) {
            setBusy(true);
            try {
                await deleteZoneFromMission(missionId, zoneId);
            } catch {
                // 오류 메시지는 context에서 표시합니다.
            } finally {
                setBusy(false);
            }
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return "";
        const date = new Date(dateString);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    };

    return (
        <div className="relative min-h-[calc(100vh-80px)] overflow-hidden bg-ares-bg px-5 py-10">
            <WebBackground />

            {/* 배경 거미줄 위에 콘텐츠를 올리기 위한 래퍼 */}
            <div className="relative z-1 mx-auto max-w-[1000px]">

                {/* ─── 헤더 ─── */}
                <div className="mb-8">
                    <span className="mb-2 inline-flex items-center gap-[7px] font-mono text-[10px] font-medium tracking-[2px] text-mint">
                        <span className="inline-block size-[7px] rounded-full bg-mint shadow-[0_0_8px_rgba(0,215,204,0.7)] animate-heartbeat" />
                        MISSION CONTROL
                    </span>
                    <h2 className="mb-2 text-2xl font-extrabold tracking-[-0.2px] text-ares-text">미션 등록 및 관리</h2>
                    <p className="font-mono text-[13px] text-ares-text/60">
                        <span className="mr-1 text-mint">&gt;</span> 새로운 미션을 할당하고 현재 진행 중인 미션을 확인하세요
                        <span className="text-mint animate-blink">_</span>
                    </p>
                </div>

                {/* ─── 미션 입력 ─── */}
                <div className={`${PANEL} relative overflow-hidden p-6`}>
                    <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />

                    <form onSubmit={addMissionHandler} className="flex flex-col gap-2.5 md:flex-row md:gap-3">
                        <div className="flex flex-1 gap-2">
                            <select value={selectSido} onChange={sidoChangeHandler} className={SELECT}>
                                <option value="">시/도 선택</option>
                                {Object.keys(REGION_DATA).map(sido => (
                                    <option key={sido} value={sido}>{sido}</option>
                                ))}
                            </select>
                            <select
                                value={selectGunGu}
                                onChange={gunguChangeHandler}
                                disabled={!selectSido}
                                className={SELECT}
                            >
                                <option value="">구/군 선택</option>
                                {selectSido && Object.keys(REGION_DATA[selectSido]).map(ungu => (
                                    <option key={ungu} value={ungu}>{ungu}</option>
                                ))}
                            </select>
                            <select
                                value={selectDong}
                                onChange={(e) => setSelectDong(e.target.value)}
                                disabled={!selectGunGu}
                                className={SELECT}
                            >
                                <option value="">동/읍/면 선택</option>
                                {selectGunGu && REGION_DATA[selectSido][selectGunGu].map(dong => (
                                    <option key={dong} value={dong}>{dong}</option>
                                ))}
                            </select>
                        </div>
                        <input
                            type="text"
                            value={missionText}
                            onChange={(e) => setMissionText(e.target.value)}
                            placeholder="미션 내용을 입력하세요."
                            className={`${FIELD} flex-1`}
                        />
                        <button
                            type="submit"
                            disabled={busy}
                            className="cursor-pointer whitespace-nowrap rounded-[10px] bg-mint px-8 py-3.5 font-mono text-sm font-bold uppercase tracking-[1.5px] text-white transition-colors duration-200 hover:bg-mint-hover disabled:cursor-wait disabled:opacity-60"
                        >
                            {busy ? "처리 중..." : "등록"}
                        </button>
                    </form>
                </div>

                {/* ─── 탭 ─── */}
                <div className="mt-8 flex gap-1 border-b border-white/10">
                    <button
                        className={`${TAB} ${activeTab === "ACTIVE" ? 'border-mint text-mint' : 'border-transparent text-ares-text/40 hover:text-ares-text/75'}`}
                        onClick={() => setActiveTab("ACTIVE")}
                    >
                        현재 미션 <span className="ml-1 rounded-full bg-mint/14 px-2 py-0.5 text-[11px] text-mint">{activeMissions.length}</span>
                    </button>
                    <button
                        className={`${TAB} ${activeTab === "COMPLETED" ? 'border-mint text-mint' : 'border-transparent text-ares-text/40 hover:text-ares-text/75'}`}
                        onClick={() => setActiveTab("COMPLETED")}
                    >
                        완료된 미션 <span className="ml-1 rounded-full bg-safe/12 px-2 py-0.5 text-[11px] text-safe">{completedMissions.length}</span>
                    </button>
                </div>

                {/* ─── 현재 미션 ─── */}
                {activeTab === "ACTIVE" && (
                    <div className="mt-8">
                        <h3 className="text-[15px] font-semibold text-ares-text">
                            현재 미션 목록 <span className="ml-1 font-mono text-mint">{activeMissions.length}</span>
                        </h3>
                        <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
                            {activeMissions.length > 0 ? (
                                activeMissions.map((mission, idx) => {
                                    const isSelected = Number(selectedMissionId) === Number(mission.id);
                                    const cardKey = (mission.id !== null && mission.id !== undefined)
                                        ? `active-${mission.id}`
                                        : `active-fallback-${idx}`;
                                    const hasOperator = mission.zones && mission.zones.some(z => z.operator);

                                    return (
                                        <div
                                            key={cardKey}
                                            onClick={() => cardSelectHandler(mission.id)}
                                            className={`cursor-pointer rounded-2xl border p-5 backdrop-blur-[10px] transition-all duration-200 hover:-translate-y-0.5 ${
                                                isSelected
                                                    ? 'border-mint bg-mint/6 shadow-[0_0_24px_rgba(0,215,204,0.12)]'
                                                    : 'border-white/8 bg-ares-panel hover:border-mint/40'
                                            }`}
                                        >
                                            <div className="mb-4 flex justify-between">
                                                <span className="font-mono text-xs text-ares-text/40">{formatDate(mission.startedAt)}</span>
                                                <div className="flex gap-1.5">
                                                    <button
                                                        disabled={busy}
                                                        onClick={(e) => completeMissionHandler(mission.id, e)}
                                                        className={`${MINI_BTN} border-safe/40 bg-safe/10 text-safe hover:bg-safe/20`}
                                                    >
                                                        완료
                                                    </button>
                                                    <button
                                                        disabled={busy}
                                                        onClick={(e) => deleteMissionHandler(mission.id, e)}
                                                        className={`${MINI_BTN} border-white/10 bg-white/4 text-ares-text/60 hover:border-danger/40 hover:text-danger`}
                                                    >
                                                        삭제
                                                    </button>
                                                </div>
                                            </div>

                                            <p className="mb-5 text-base font-semibold leading-relaxed text-ares-text">
                                                <strong className="text-mint">[{mission.sido} {mission.sigungu} {mission.dong}]</strong>
                                                <br />
                                                {mission.description}
                                            </p>

                                            {isSelected && (
                                                <div className="mb-3 mt-4 border-t border-white/8 pt-4" onClick={(e) => e.stopPropagation()}>
                                                    <h4 className="mb-2.5 font-mono text-xs font-bold tracking-[1px] text-ares-text/60">미션 구역 설정</h4>
                                                    <div className="mb-3.5 flex flex-wrap gap-1.5">
                                                        {mission.zones && mission.zones.length > 0 ? (
                                                            mission.zones.map(zone => (
                                                                <span
                                                                    key={zone.id}
                                                                    className="rounded-md border border-mint/30 bg-mint/10 px-2.5 py-1 text-xs font-semibold text-mint"
                                                                >
                                                                    {zone.zoneName} {zone.operator ? `(${zone.operator})` : '(대기)'}
                                                                    <button
                                                                        type="button"
                                                                        disabled={busy}
                                                                        onClick={() => deleteZoneHandler(mission.id, zone.id)}
                                                                        className="ml-1.5 cursor-pointer text-[13px] text-danger disabled:cursor-wait disabled:opacity-50"
                                                                    >
                                                                        ×
                                                                    </button>
                                                                </span>
                                                            ))
                                                        ) : (
                                                            <p className="my-1 text-xs text-ares-text/40">설정된 구역이 없습니다.</p>
                                                        )}
                                                    </div>

                                                    <form
                                                        onSubmit={async (e) => {
                                                            e.preventDefault();
                                                            if (busy) return;
                                                            const form = e.currentTarget;
                                                            const value = form.zoneInput.value;
                                                            setBusy(true);
                                                            try {
                                                                await addZoneHandler(mission.id, value);
                                                                form.zoneInput.value = "";
                                                            } catch {
                                                                // 실패한 입력값은 그대로 유지합니다.
                                                            } finally {
                                                                setBusy(false);
                                                            }
                                                        }}
                                                        className="flex gap-1.5"
                                                    >
                                                        <input
                                                            type="text"
                                                            name="zoneInput"
                                                            placeholder="예 : A구역 지하 1층 외곽 로비"
                                                            className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[13px] text-ares-text outline-none transition-colors duration-200 placeholder:text-ares-text/35 focus:border-mint"
                                                        />
                                                        <button
                                                            type="submit"
                                                            disabled={busy}
                                                            className="cursor-pointer whitespace-nowrap rounded-lg border border-mint/40 bg-mint/14 px-3.5 text-[13px] font-semibold text-mint transition-colors duration-200 hover:bg-mint/24 disabled:cursor-wait disabled:opacity-50"
                                                        >
                                                            설정
                                                        </button>
                                                    </form>
                                                </div>
                                            )}

                                            <div className="flex items-center justify-between">
                                                <span className="rounded-full bg-white/6 px-2.5 py-1 text-xs font-bold text-ares-text/60">
                                                    {mission.zones && mission.zones.length > 0 ? `구역 ${mission.zones.length}개 설정됨` : "구역 설정 대기"}
                                                </span>
                                                <span
                                                    className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                                                        hasOperator
                                                            ? 'border-mint/40 bg-mint/12 text-mint'
                                                            : 'border-warning/40 bg-warning/12 text-warning'
                                                    }`}
                                                >
                                                    {hasOperator ? '진행중' : '대기중'}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="col-span-full rounded-2xl border border-dashed border-white/10 py-12 text-center font-mono text-sm text-ares-text/40">
                                    등록된 미션이 없습니다.
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ─── 완료된 미션 ─── */}
                {activeTab === "COMPLETED" && (
                    <div className="mt-8">
                        <h3 className="text-[15px] font-semibold text-ares-text">
                            완료된 미션 이력 <span className="ml-1 font-mono text-safe">{completedMissions.length}</span>
                        </h3>
                        <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
                            {completedMissions.length > 0 ? (
                                completedMissions.map((mission) => (
                                    <div
                                        key={mission.id}
                                        onClick={() => setSelectedCompletedMission(mission)}
                                        className="cursor-pointer rounded-2xl border border-white/8 bg-ares-panel p-5 opacity-80 backdrop-blur-[10px] transition-all duration-200 hover:-translate-y-0.5 hover:border-safe/40 hover:opacity-100"
                                    >
                                        <div className="mb-4 flex justify-between">
                                            <span className="font-mono text-xs text-ares-text/40">{formatDate(mission.startedAt)}</span>
                                            <button
                                                disabled={busy}
                                                        onClick={(e) => deleteMissionHandler(mission.id, e)}
                                                className={`${MINI_BTN} border-white/10 bg-white/4 text-ares-text/60 hover:border-danger/40 hover:text-danger`}
                                            >
                                                삭제
                                            </button>
                                        </div>
                                        <p className="mb-5 text-base font-semibold leading-relaxed text-ares-text/80">
                                            <strong className="text-ares-text">[{mission.sido} {mission.sigungu} {mission.dong}]</strong>
                                            <br />
                                            {mission.description}
                                        </p>
                                        <div className="flex items-center justify-between">
                                            <span className="rounded-full bg-white/6 px-2.5 py-1 text-xs font-bold text-ares-text/60">상황 종료됨</span>
                                            <span className="rounded-full border border-safe/40 bg-safe/12 px-2 py-0.5 text-[11px] font-bold text-safe">완료</span>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="col-span-full rounded-2xl border border-dashed border-white/10 py-12 text-center font-mono text-sm text-ares-text/40">
                                    이전 완료 이력이 존재하지 않습니다.
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* ─── 완료 미션 상세 모달 ─── */}
            {selectedCompletedMission && (
                <div
                    className="fixed inset-0 z-1000 flex items-center justify-center bg-black/70 backdrop-blur-sm"
                    onClick={() => setSelectedCompletedMission(null)}
                >
                    <div
                        className="max-h-[80vh] w-[520px] max-w-[90vw] overflow-y-auto rounded-[20px] border border-mint/25 bg-ares-surface shadow-[0_24px_48px_rgba(0,0,0,0.6)]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-white/8 px-7 py-3">
                            <h3 className="text-[17px] font-extrabold text-ares-text">미션 이력 상세</h3>
                            <button
                                className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-white/6 text-base text-ares-text/60 transition-colors duration-200 hover:bg-mint/16 hover:text-mint"
                                onClick={() => setSelectedCompletedMission(null)}
                            >
                                ×
                            </button>
                        </div>

                        <div className="px-7 py-6">
                            <div className="mb-6 grid grid-cols-2 gap-4 border-b border-white/8 pb-6">
                                {[
                                    ['지역', `${selectedCompletedMission.sido} ${selectedCompletedMission.sigungu} ${selectedCompletedMission.dong}`],
                                    ['미션 정보', selectedCompletedMission.description],
                                    ['시작 시각', formatDate(selectedCompletedMission.startedAt)],
                                    ['종료 시각', formatDate(selectedCompletedMission.endedAt)],
                                ].map(([label, value]) => (
                                    <div key={label} className="flex flex-col gap-1">
                                        <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-ares-text/40">{label}</span>
                                        <span className="text-sm font-semibold text-ares-text">{value}</span>
                                    </div>
                                ))}
                            </div>

                            <div className="flex flex-col gap-2.5">
                                <p className="font-mono text-[13px] font-bold text-ares-text/60">구역 현황</p>
                                {selectedCompletedMission.zones && selectedCompletedMission.zones.length > 0 ? (
                                    <div className="flex flex-col gap-2">
                                        {selectedCompletedMission.zones.map(zone => {
                                            const st = ZONE_STATUS[zone.status] || { label: '대기', cls: 'border-white/15 bg-white/6 text-ares-text/60' };
                                            return (
                                                <div
                                                    key={zone.id}
                                                    className="flex items-center gap-2.5 rounded-[10px] border border-white/8 bg-white/3 px-4 py-3"
                                                >
                                                    <span className="flex-1 text-[13px] font-bold text-ares-text">{zone.zoneName}</span>
                                                    <span className="text-xs text-ares-text/60">👤 {zone.operator || zone.lastOperator || '미배정'}</span>
                                                    <span className="text-xs text-ares-text/60">🤖 {zone.robotId || zone.lastRobotId || '미배정'}</span>
                                                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>
                                                        {st.label}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="my-1 text-xs text-ares-text/40">구역 정보 없음</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default MissionAdd;