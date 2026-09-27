import React, { useState, useEffect } from 'react';
import { Link } from '../router';
import { useNavigate } from '../router-hooks';
import PatientList from '../components/PatientList';
import { useMissions } from '../context/MissionContext';
import { API_URL } from '../config';
import { parseDetectionConfidence } from '../utils/survivors';
import AuthenticatedMjpeg from '../components/AuthenticatedMjpeg';
import DetectionLoadStatus from '../components/DetectionLoadStatus';
import useSurvivors from '../hooks/useSurvivors';
import WebBackground from '../components/WebBackground';
import Robot3DView from '../components/Robot3DView';

// ─── 공통 스타일 ──────────────────────────────────────────
const PANEL = 'rounded-2xl border border-white/8 bg-ares-panel backdrop-blur-[10px] shadow-[0_12px_32px_rgba(0,0,0,0.35)]';
const SECTION_TITLE = 'font-mono text-xs font-bold uppercase tracking-[1.5px] text-ares-text/60';
const META_LABEL = 'font-mono text-[10px] font-bold tracking-[1.5px] text-ares-text/40';
const META_VALUE = 'font-mono text-sm font-bold text-ares-text';

// 로그 · 비율 점 색상
const DOT = {
  blue: 'bg-mint',
  green: 'bg-safe',
  orange: 'bg-warning',
  red: 'bg-danger',
};

function Dot({ tone = 'blue' }) {
  return <i className={`mr-2 inline-block size-2 shrink-0 rounded-full ${DOT[tone] || DOT.blue}`} />;
}

function StatCard({ label, value, tone = 'text-ares-text' }) {
  return (
    <div className={`${PANEL} flex flex-col gap-2 p-4`}>
      <span className="font-mono text-[11px] font-bold tracking-[0.5px] text-ares-text/45">{label}</span>
      <span className={`font-mono text-2xl font-extrabold ${tone}`}>{value}</span>
    </div>
  );
}

function RatioItem({ tone, label, value, percent }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[13px]">
        <span className="flex items-center text-ares-text/70"><Dot tone={tone} />{label}</span>
        <strong className="font-mono text-ares-text">{value}</strong>
      </div>
      {percent != null && (
        <div className="h-1 overflow-hidden rounded-full bg-white/6">
          <div className={`h-full rounded-full ${DOT[tone]} transition-[width] duration-500`} style={{ width: `${percent}%` }} />
        </div>
      )}
    </div>
  );
}

function MainVideoPreview({ active, robotId }) {
  const [status, setStatus] = useState('connecting');
  const [retryKey, setRetryKey] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const connected = active && status === 'connected';
  return (
    <>
      <Link to="/monitoring" className="group block">
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-3.5">
          <span className="font-mono text-xs font-bold tracking-[0.5px] text-ares-text/70 transition-colors duration-200 group-hover:text-mint">
            실시간 모니터링 바로가기 〉
          </span>
          <span
            className={`font-mono text-[11px] font-bold ${connected ? 'text-safe' : 'text-ares-text/45'}`}
            role="status"
          >
            ● {connected ? '영상 수신 중' : !active ? '카메라 연결 대기 중'
              : status === 'error' ? '영상 수신 중단' : '영상 연결 중...'}
          </span>
        </div>
      </Link>
      <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-ares-video">
        {!active ? (
          <span className="px-6 text-center font-mono text-[13px] text-ares-text/40">관제 페이지에서 모니터링을 시작해주세요.</span>
        ) : status === 'error' ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 text-center">
            <p className="font-mono text-[13px] text-danger">{errorMessage}</p>
            <button
              type="button"
              onClick={() => {
                setStatus('connecting');
                setRetryKey((value) => value + 1);
              }}
              className="cursor-pointer rounded-lg border border-mint/40 px-4 py-2 font-mono text-xs font-bold text-mint transition-colors duration-200 hover:bg-mint/10"
            >
              영상 다시 연결
            </button>
          </div>
        ) : (
          <AuthenticatedMjpeg
            robotId={robotId}
            retryKey={retryKey}
            className="block h-full w-full object-contain"
            onConnected={() => setStatus('connected')}
            onError={(error) => { setStatus('error'); setErrorMessage(error.message); }}
          />
        )}
      </div>
    </>
  );
}

function Main({ isLive, selection, user, resetSelection }) {
  const navigate = useNavigate();
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());

  const { missions } = useMissions();

  // ─── 로직은 main 코드와 동일 ───
  const currentMission = missions.find(m => m.id === selection.missionId || m.id === Number(selection.missionId));
  const currentZone = currentMission?.zones?.find(z => z.id === selection.zoneId || z.id === Number(selection.zoneId));

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { patient, loading, error, updatedAt } = useSurvivors({ missionId: selection?.missionId });

  const [logs, setLogs] = useState(()=>{
    const logSave = sessionStorage.getItem("ares_logs");
    try {
      return logSave ? JSON.parse(logSave) : [];
    } catch {
      sessionStorage.removeItem("ares_logs");
      return [];
    }
  })

  useEffect(()=>{
    sessionStorage.setItem('ares_logs', JSON.stringify(logs));
    localStorage.removeItem('ares_logs');
    localStorage.removeItem('ares_log');
    localStorage.removeItem('ares_patients');
  },[logs]);

  const totalCount = patient.length;
  const countsAvailable = Boolean(updatedAt);
  const coordinateCount = patient.filter(p => p.lat !== '-' && p.lng !== '-').length;
  const confidenceValues = patient
    .map(p => parseDetectionConfidence(p.detectionConfidence))
    .filter(value => value !== null);
  const confidenceCount = confidenceValues.length;
  const averageConfidence = confidenceCount > 0
    ? confidenceValues.reduce((sum, value) => sum + value, 0) / confidenceCount
    : null;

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
      const response = await fetch(`${API_URL}/missions/zones/${selection.zoneId}/abort`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
         }
      });

      if (response.ok) {
        alert("구역 탐색이 중단되었습니다.");
        setLogs(prev => [{
          id: Date.now(),
          message: `${currentZone?.zoneName || '구역'} 탐색 중단 처리됨`,
          time: new Date().toLocaleString(),
          type: "orange"
        }, ...prev].slice(0,5));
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
      const response = await fetch(`${API_URL}/missions/zones/${selection.zoneId}/complete`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
         }
      });

      if (response.ok) {
        alert("구역 탐색이 완료되어 종료되었습니다.");
        setLogs(prev => [{
          id: Date.now(),
          message: `${currentZone?.zoneName || '구역'} 탐색 최종 종료`,
          time: new Date().toLocaleString(),
          type: "green"
        }, ...prev].slice(0,5));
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

  const coordinatePercent = totalCount > 0 ? ((coordinateCount / totalCount) * 100).toFixed(1) : 0;
  const confidencePercent = totalCount > 0 ? ((confidenceCount / totalCount) * 100).toFixed(1) : 0;

  return (
    <main className="relative min-h-[calc(100vh-80px)] overflow-hidden bg-ares-bg px-5 pb-24 pt-8 lg:px-10">
      <WebBackground />

      <div className="relative z-1 mx-auto flex max-w-[1400px] flex-col gap-6">

        {/* ─── 미션 배너 ─── */}
        <div className={`${PANEL} relative overflow-hidden border-mint/25 p-6`}>
          <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />

          <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0">
              <span className="mb-2 inline-flex items-center gap-[7px] font-mono text-[10px] font-medium tracking-[2px] text-mint">
                <span className="inline-block size-[7px] rounded-full bg-mint shadow-[0_0_8px_rgba(0,215,204,0.7)] animate-heartbeat" />
                CURRENT MISSION
              </span>
              <h1 className="truncate text-2xl font-extrabold tracking-[-0.3px] text-ares-text">
                {currentMission ? currentMission.description : "미션 정보 없음"}
              </h1>
            </div>

            <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
              <div className="flex flex-col gap-1">
                <span className={META_LABEL}>OPERATOR</span>
                <span className={META_VALUE}>{user}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className={META_LABEL}>ASSIGNED ZONE</span>
                <span className={`${META_VALUE} text-safe`}>
                  {currentZone ? currentZone.zoneName : "구역 정보 없음"}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className={META_LABEL}>ROBOT ID</span>
                <span className={`${META_VALUE} text-mint`}>{selection.robotId}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className={META_LABEL}>SYSTEM TIME</span>
                <span className={META_VALUE}>{currentTime}</span>
              </div>
            </div>

            <div className="flex shrink-0 gap-2">
              <button
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-warning/45 bg-warning/10 px-4 py-2.5 font-mono text-xs font-bold text-warning transition-colors duration-200 hover:bg-warning/20"
                onClick={handleAbortZone}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="5" y="3" width="4" height="18" rx="1"/>
                  <rect x="15" y="3" width="4" height="18" rx="1"/>
                </svg>
                구역 탐색 중단
              </button>
              <button
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-safe/45 bg-safe/10 px-4 py-2.5 font-mono text-xs font-bold text-safe transition-colors duration-200 hover:bg-safe/20"
                onClick={handleCompleteZone}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                구역 탐색 종료
              </button>
            </div>
          </div>
        </div>

        {/* ─── 상단: 통계 + 탐색 위치 ─── */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <StatCard label="Total 탐지 기록" value={countsAvailable ? totalCount : '-'} />
              <StatCard label="Position 좌표 확보" value={countsAvailable ? coordinateCount : '-'} tone="text-mint" />
              <StatCard label="Confidence 신뢰도 제공" value={countsAvailable ? confidenceCount : '-'} tone="text-mint" />
              <StatCard
                label="Average 평균 신뢰도"
                value={averageConfidence == null ? '-' : `${(averageConfidence * 100).toFixed(1)}%`}
                tone="text-safe"
              />
            </div>

            <div className={`${PANEL} flex flex-1 flex-col justify-evenly gap-4 p-5`}>
              <p className={SECTION_TITLE}>Detection data 탐지 데이터 품질</p>
              <RatioItem tone="blue" label="상대 좌표 포함" value={`${coordinatePercent}%`} percent={coordinatePercent} />
              <RatioItem tone="green" label="신뢰도 포함" value={`${confidencePercent}%`} percent={confidencePercent} />
              <RatioItem tone="orange" label="의료 상태 판정" value="제공 안 함" />
            </div>
          </div>

          <div className={`${PANEL} flex flex-col gap-3 p-6`}>
            <h3 className={`${SECTION_TITLE} mb-1`}>탐색 위치</h3>
            <div className="relative min-h-[400px] flex-1 overflow-hidden rounded-xl border border-white/8 bg-ares-video">
              <div className="absolute inset-0">
                <Robot3DView robotId={selection?.robotId} />
              </div>
            </div>

            <p className="text-lg font-bold text-ares-text">
              {currentMission ? `${currentMission.sido} ${currentMission.sigungu} ${currentMission.dong}` : '미션 위치 정보 없음'}
            </p>
            <p className="inline-flex w-fit items-center rounded-full border border-safe/40 bg-safe/10 px-3 py-1 font-mono text-xs font-bold text-safe">
              {currentZone ? currentZone.zoneName : '구역 정보 없음'}
            </p>

            <div className="mt-3 border-t border-white/8 pt-4">
              <h4 className="mb-2 text-sm font-bold text-ares-text">탐지 위치·구조 우선순위</h4>
              <p className="mb-1.5 text-[13px] leading-relaxed text-ares-text/60">탐지 상대 좌표와 환경 참고점수는 아래 탐지 기록에서 함께 확인합니다.</p>
              <p className="text-[13px] leading-relaxed text-ares-text/60">같은 인물이 여러 번 탐지될 수 있어 기록 건수와 실제 인원수는 다를 수 있습니다.</p>
            </div>

            <a
              href="#detection-records"
              className="mt-auto inline-flex w-fit items-center rounded-lg border border-mint/40 px-4 py-2 font-mono text-xs font-bold text-mint transition-colors duration-200 hover:bg-mint/10"
            >
              탐지 기록으로 이동 ↓
            </a>
          </div>
        </div>

        {/* ─── 중단: 영상 + 탐지 기록 ─── */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className={`${PANEL} min-w-0 overflow-hidden`}>
            <MainVideoPreview key={`${selection.robotId}:${isLive}`}
              robotId={selection.robotId} active={isLive} />
          </div>

          <div className={`${PANEL} flex min-w-0 scroll-mt-24 flex-col p-5`} id="detection-records">
            <h3 className={`${SECTION_TITLE} mb-4`}>탐지 기록 · 구조 우선순위</h3>
            <DetectionLoadStatus loading={loading} error={error} updatedAt={updatedAt} />
            <div className="max-h-[420px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-[3px] [&::-webkit-scrollbar-thumb]:rounded-sm [&::-webkit-scrollbar-thumb]:bg-mint/35">
              {!selection?.missionId ? (
                <p className="py-8 text-center font-mono text-[13px] text-ares-text/45">미션을 선택하면 탐지 기록을 확인할 수 있습니다.</p>
              ) : !loading && !(error && !updatedAt) && <PatientList key={selection.missionId} patient={patient} />}
            </div>
          </div>
        </div>

      </div>
    </main>
  );
}

export default Main;