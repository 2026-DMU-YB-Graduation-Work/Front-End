import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PatientList from '../components/PatientList';
import { useMissions } from '../context/MissionContext';
import TerrainScan3D from '../components/Terrainscan3d';

// ─── 공통 스타일 ──────────────────────────────────────────
// 지형 위에 떠 있는 패널 (AuthSelect보다 불투명하게)
const PANEL =
  'bg-ares-panel border border-mint/25 rounded-2xl backdrop-blur-[10px] shadow-[0_12px_32px_rgba(0,0,0,0.45)]';

const MISSION_BTN =
  'inline-flex items-center gap-1.5 px-4 py-2 text-[11px] font-semibold cursor-pointer rounded-full border border-white/10 bg-white/4 text-ares-text/75 transition-colors duration-150';

const PULSE_SPEED = {
  fast: 'animate-pulse-line-fast',
  slow: 'animate-pulse-line-slow',
  normal: 'animate-pulse-line',
};

// 맥박선 - 이 컨셉의 시각적 정체성. 필요한 곳마다 재사용
function PulseWave({ color = '#00d7cc', height = 22, speed = 'normal' }) {
  return (
    <svg viewBox="0 0 220 40" preserveAspectRatio="none" className="block w-full" style={{ height }}>
      <polyline
        points="0,20 26,20 34,20 40,4 46,36 52,20 60,20 92,20 100,20 106,8 112,32 118,20 126,20 220,20"
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`[stroke-dasharray:340] [stroke-dashoffset:340] ${PULSE_SPEED[speed] || PULSE_SPEED.normal}`}
      />
    </svg>
  );
}

// 배너 우측 정보 한 칸
function InfoItem({ label, value, highlight = false }) {
  return (
    <div className="flex flex-col gap-0.5 text-right">
      <span className="font-mono text-[9px] font-medium tracking-[1px] text-ares-text/40">{label}</span>
      <span className={`font-mono text-[13px] font-medium ${highlight ? 'text-mint' : 'text-ares-text'}`}>
        {value}
      </span>
    </div>
  );
}

// 좌측 통계 카드
function StatCard({ label, value, valueClass = 'text-ares-text', children }) {
  return (
    <div className="relative flex h-[78px] flex-col justify-between overflow-hidden rounded-xl border border-white/5 bg-white/3 p-3">
      <span className="text-[10px] font-medium text-ares-text/45">{label}</span>
      <span className={`font-mono text-[22px] font-semibold ${valueClass}`}>{value}</span>
      {children}
    </div>
  );
}

// 상태 분포 한 줄
function RatioItem({ dotClass, label, count, total }) {
  const percent = total > 0 ? ((count / total) * 100).toFixed(1) : 0;
  return (
    <div className="mt-2.5 flex items-center justify-between text-xs text-ares-text/70">
      <span>
        <i className={`mr-2 inline-block size-[7px] rounded-full ${dotClass}`} /> {label}
      </span>
      <strong className="font-mono text-[13px] font-medium text-ares-text">{percent}%</strong>
    </div>
  );
}

function Main({ isLive, selection, user, resetSelection }) {
  const [robots, setRobots] = useState([
    {
      id: 'RB-01',
      color: '#00d7cc',
      heading: 45,
      path: [
        { x: 0, y: 0 },
        { x: 500, y: 300 },
        { x: 900, y: 700 },
        { x: 1400, y: 900 },
        { x: 2000, y: 1200 },
      ],
    },
  ]);

  const PI_IP = "172.16.101.161";
  const streamUrl = `http://${PI_IP}:5000/video_feed`;

  const navigate = useNavigate();
  const [selectedVictim, setSelectedVictim] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());

  const [isListCollapsed, setIsListCollapsed] = useState(false);
  const [isStreamExpanded, setIsStreamExpanded] = useState(false);

  const { missions } = useMissions();

  const currentMission = missions.find(m => m.id === selection.missionId || m.id === Number(selection.missionId));
  const currentZone = currentMission?.zones?.find(z => z.id === selection.zoneId || z.id === Number(selection.zoneId));

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(timer);
  }, []);

  const [patient, setPatient] = useState(() => {
    const patientSave = localStorage.getItem('ares_patients');
    return patientSave ? JSON.parse(patientSave) : [
      { id: 1, name: "부상자 1", lat: "36.55", lng: "56.458", status: "위급", details: "의식 불명, 다량 출혈 발생. 즉시 구조 대기 중." },
      { id: 2, name: "부상자 2", lat: "36.52", lng: "56.460", status: "양호", details: "가벼운 찰과상. 스스로 이동 가능함." },
    ];
  });

  const [logs, setLogs] = useState(() => {
    const logSave = localStorage.getItem("ares_logs");
    return logSave ? JSON.parse(logSave) : [];
  });

  useEffect(() => {
    localStorage.setItem('ares_patients', JSON.stringify(patient));
    localStorage.setItem('ares_logs', JSON.stringify(logs));
  }, [patient, logs]);

  const totalCount = patient.length;
  const emergencyCount = patient.filter(p => p.status === "위급").length;
  const cautionCount = patient.filter(p => p.status === "주의").length;
  const normalCount = patient.filter(p => p.status === "양호").length;

  useEffect(() => {
    let simulation;
    if (isLive) {
      simulation = setInterval(() => {
        const status = ["위급", "주의", "양호"];
        const randomStatus = status[Math.floor(Math.random() * status.length)];
        const newId = Date.now();

        setPatient(prev => {
          const newPatient = {
            id: newId,
            name: `부상자 ${prev.length + 1}`,
            lat: (36.5 + Math.random() * 0.1).toFixed(3),
            lng: (56.4 + Math.random() * 0.1).toFixed(3),
            status: randomStatus,
          };
          return [newPatient, ...prev];
        });
        setLogs(prev => [{
          id: newId,
          message: `신규 인원 발견 : ${randomStatus} 환자`,
          time: new Date().toLocaleString(),
          type: randomStatus === "위급" ? "red" : "blue"
        }, ...prev].slice(0, 5));
      }, 7000);
    }
    return () => {
      if (simulation) clearInterval(simulation);
    };
  }, [isLive, patient.length]);

  const handleAbortZone = async () => {
    if (!selection?.zoneId) {
      alert("선택된 구역 정보가 없습니다.");
      return;
    }
    if (!window.confirm("현재 구역 탐색을 중단하시겠습니까?\n(로봇 해제 후 다시 선택 및 재개가 가능합니다.)")) {
      return;
    }
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`http://localhost:8086/api/missions/zones/${selection.zoneId}/abort`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        alert("구역 탐색이 중단되었습니다.");
        setLogs(prev => [{
          id: Date.now(),
          message: `${currentZone?.zoneName || '구역'} 탐색 중단 처리됨`,
          time: new Date().toLocaleString(),
          type: "orange"
        }, ...prev].slice(0, 5));
        resetSelection();
        navigate('/select');
      } else {
        const errorText = await response.text();
        alert(`중단 처리 실패: ${errorText}`);
      }
    } catch (error) {
      console.error("API 호출 중 에러 발생:", error);
      alert("서버와 통신 중 오류가 발생했습니다.");
    }
  };

  const handleCompleteZone = async () => {
    if (!selection?.zoneId) {
      alert("선택된 구역 정보가 없습니다.");
      return;
    }
    if (!window.confirm("현재 구역 탐색을 최종 종료하시겠습니까?\n(종료 후 이 구역은 다시 탐색할 수 없습니다.)")) {
      return;
    }
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`http://localhost:8086/api/missions/zones/${selection.zoneId}/complete`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        alert("구역 탐색이 완료되어 종료되었습니다.");
        setLogs(prev => [{
          id: Date.now(),
          message: `${currentZone?.zoneName || '구역'} 탐색 최종 종료`,
          time: new Date().toLocaleString(),
          type: "green"
        }, ...prev].slice(0, 5));
        resetSelection();
        navigate('/select');
      } else {
        const errorText = await response.text();
        alert(`종료 처리 실패: ${errorText}`);
      }
    } catch (error) {
      console.error("API 호출 중 에러 발생:", error);
      alert("서버와 통신 중 오류가 발생했습니다.");
    }
  };

  return (
    <main className="relative h-screen w-full overflow-hidden bg-ares-bg">

      {/* 3D 지형 레이어 */}
      <div className="absolute inset-0 z-0">
        <TerrainScan3D
          pathPointsMM={robots[0].path}
          headingDeg={robots[0].heading}
          accentColor="#00d7cc"
          bgColor="#0B0B0D"
          unexploredColor="#1a2024"
        />
      </div>

      {/* 상단 미션 배너 */}
      <div
        className={`${PANEL} absolute inset-x-[18px] top-[18px] z-2 flex h-[78px] flex-nowrap items-center justify-between gap-[22px] overflow-hidden px-[26px]`}
      >
        <div className="flex min-w-0 max-w-[300px] flex-col gap-1.5">
          <span className="inline-flex items-center gap-[7px] font-mono text-[10px] font-medium tracking-[2px] text-mint">
            <span className="inline-block size-[7px] rounded-full bg-mint shadow-[0_0_8px_rgba(0,215,204,0.7)] animate-heartbeat" />
            CURRENT MISSION
          </span>
          <h1 className="truncate text-[17px] font-semibold tracking-[-0.2px] text-ares-text">
            {currentMission ? currentMission.description : "미션 정보 없음"}
          </h1>
        </div>

        {/* 배너 중앙: 전체 맥박 신호 (미션 전반의 생명 신호를 상징) */}
        <div className="w-[140px] shrink-0">
          <PulseWave height={26} speed={emergencyCount > 0 ? "fast" : "normal"} />
        </div>

        <div className="flex shrink-0 items-center gap-[26px]">
          <InfoItem label="OPERATOR" value={user} />
          <InfoItem label="ASSIGNED ZONE" value={currentZone ? currentZone.zoneName : "구역 정보 없음"} />
          <InfoItem label="ROBOT ID" value={selection.robotId} />
          <InfoItem label="SYSTEM TIME" value={currentTime} highlight />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            className={`${MISSION_BTN} hover:border-warning/40 hover:bg-warning/14 hover:text-warning`}
            onClick={handleAbortZone}
          >
            구역 탐색 중단
          </button>
          <button
            className={`${MISSION_BTN} hover:border-danger/40 hover:bg-danger/14 hover:text-danger`}
            onClick={handleCompleteZone}
          >
            구역 탐색 종료
          </button>
        </div>
      </div>

      {/* 좌측 레일: 통계 패널 + 카메라 화면 */}
      <div className="absolute bottom-[18px] left-[18px] top-28 z-2 flex w-[276px] flex-col gap-3.5">
        <div className={`${PANEL} flex shrink-0 flex-col gap-4 p-[18px]`}>
          <div className="grid grid-cols-2 gap-2.5">
            <StatCard label="Total 전체" value={totalCount} />
            <StatCard label="Emergency 위급" value={emergencyCount} valueClass="text-danger">
              {/* 위급 카드에는 빠른 맥박선이 배경처럼 깔림 */}
              <div className="absolute inset-x-3 bottom-1.5 opacity-50">
                <PulseWave color="#ff4d6d" height={16} speed="fast" />
              </div>
            </StatCard>
            <StatCard label="Caution 주의" value={cautionCount} valueClass="text-warning" />
            <StatCard label="Normal 양호" value={normalCount} valueClass="text-safe" />
          </div>

          <div className="border-t border-white/8 pt-3.5">
            <p className="mb-3 text-[10px] font-semibold tracking-[1px] text-ares-text/45">
              State distribution 상태 분포
            </p>
            <RatioItem
              dotClass="bg-danger shadow-[0_0_6px_rgba(255,77,109,0.5)]"
              label="위급"
              count={emergencyCount}
              total={totalCount}
            />
            <RatioItem dotClass="bg-warning" label="주의" count={cautionCount} total={totalCount} />
            <RatioItem dotClass="bg-safe" label="양호" count={normalCount} total={totalCount} />
          </div>
        </div>

        {/* 카메라 스트림 */}
        <div className={`${PANEL} flex min-h-0 flex-1 flex-col overflow-hidden`}>
          <div
            className="flex shrink-0 cursor-pointer items-center justify-between border-b border-white/8 px-3.5 py-2.5"
            onClick={() => setIsStreamExpanded(prev => !prev)}
          >
            <span className={`text-[11px] font-semibold ${isLive ? 'text-safe' : 'text-warning'}`}>
              ● {isLive ? "연결됨" : "대기 중"}
            </span>
            <Link
              to="/monitoring"
              className="text-[11px] font-semibold text-mint no-underline"
              onClick={(e) => e.stopPropagation()}
            >
              전체화면 〉
            </Link>
          </div>
          <div className="relative flex min-h-[130px] flex-1 items-center justify-center overflow-hidden rounded-b-[15px] bg-ares-video">
            {isLive ? (
              <img src={streamUrl} alt="ARES Stream" className="size-full object-cover" />
            ) : (
              <span className="text-[11px] text-ares-text/40">모니터링 대기 중</span>
            )}
          </div>
        </div>
      </div>

      {/* 우측 인명 리스트 */}
      <div
        className={`${PANEL} absolute bottom-[18px] right-[18px] top-28 z-2 flex flex-col transition-[width,padding] duration-250 ${
          isListCollapsed ? 'w-[52px] px-2.5 py-[18px]' : 'w-80 p-[18px]'
        }`}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between">
          <h3
            className={`overflow-hidden whitespace-nowrap text-sm font-semibold tracking-[0.2px] text-ares-text transition-opacity ${
              isListCollapsed ? 'w-0 opacity-0' : 'opacity-100'
            }`}
          >
            인명파악 현황
          </h3>
          <button
            className="size-[26px] shrink-0 cursor-pointer rounded-full bg-white/6 text-[13px] text-ares-text/75 hover:bg-mint/16 hover:text-mint"
            onClick={() => setIsListCollapsed(prev => !prev)}
            aria-label={isListCollapsed ? "리스트 펼치기" : "리스트 접기"}
          >
            {isListCollapsed ? "‹" : "›"}
          </button>
        </div>
        {!isListCollapsed && (
          <div className="flex-1 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-[3px] [&::-webkit-scrollbar-thumb]:rounded-sm [&::-webkit-scrollbar-thumb]:bg-mint/35">
            <PatientList patient={patient} />
          </div>
        )}
      </div>

    </main>
  );
}

export default Main;