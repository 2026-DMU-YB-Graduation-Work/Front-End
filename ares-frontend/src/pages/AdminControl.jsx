import React, { useEffect, useState, useRef } from 'react';
import { useMissions } from '../context/MissionContext';
import { API_URL } from '../config';
import AuthenticatedMjpeg from '../components/AuthenticatedMjpeg';
import { formatSensorNumber, isSensorTimestampFresh, parseSensorTimestamp } from '../utils/sensors';
import WebBackground from '../components/WebBackground';

// ─── 공통 스타일 ──────────────────────────────────────────
const PANEL = 'rounded-2xl border border-mint/25 bg-ares-panel backdrop-blur-[10px] shadow-[0_12px_32px_rgba(0,0,0,0.45)]';
const SECTION_TITLE = 'mb-5 font-mono text-xs font-bold uppercase tracking-[1.5px] text-ares-text/60';
const LABEL = 'font-mono text-xs font-bold tracking-[0.5px] text-ares-text/60';
const SELECT =
  'cursor-pointer appearance-none rounded-lg border border-white/15 bg-white/5 p-3 text-sm font-medium text-ares-text outline-none transition-all duration-200 focus:border-mint focus:shadow-[0_0_0_3px_rgba(0,215,204,0.15)] disabled:cursor-not-allowed disabled:border-white/5 disabled:text-ares-text/30 [&>option]:bg-[#18181C] [&>option]:text-ares-text';
const OVERLAY_TAG = 'rounded-full px-3 py-1.5 font-mono text-xs font-bold backdrop-blur-sm';

function MetaRow({ label, value, valueClass = 'text-ares-text' }) {
  return (
    <div className="flex items-center justify-between border-b border-white/6 py-3 last:border-b-0 last:pb-0">
      <span className="text-[13px] font-semibold text-ares-text/55">{label}</span>
      <strong className={`font-mono text-[15px] font-bold ${valueClass}`}>{value}</strong>
    </div>
  );
}

function AdminControl() {
  const { missions } = useMissions();
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());

  // 드롭다운 선택을 위한 상태 관리
  const [selectedMissionId, setSelectedMissionId] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sensorData, setSensorData] = useState(null);
  const [lastSensorAt, setLastSensorAt] = useState(null);
  const [videoState, setVideoState] = useState(null);

  const videoWrapperRef = useRef(null);

  // ─── 로직은 main 코드와 동일 ───
  // 시계 타이머
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 전체화면 상태 감지 훅
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // 1. 진행중인 미션만 필터링
  const activeMissions = missions ? missions.filter(m => m.status === "IN_PROGRESS") : [];

  // 2. 선택된 미션 객체 찾기
  const currentMission = activeMissions.find(m => m.id === Number(selectedMissionId) || m.id === selectedMissionId);

  // 3. 선택된 미션 내에서 '관리자가 진입해 있는 활성 구역'만 필터링
  const activeZones = currentMission
    ? (currentMission.zones || []).filter(z => Boolean(z.operator))
    : [];

  // 4. 선택된 구역 객체 찾기
  const currentZone = activeZones.find(z => Number(z.id) === Number(selectedZoneId));
  const scopeKey = JSON.stringify([currentMission?.id, currentZone?.id, currentZone?.robotId]);
  const scopeKeyRef = useRef(scopeKey);
  scopeKeyRef.current = scopeKey;
  const currentSensor = sensorData?.scopeKey === scopeKey ? sensorData : null;
  const sensorFresh = Boolean(currentSensor) && isSensorTimestampFresh(lastSensorAt);
  const videoStatus = videoState?.scopeKey === scopeKey ? videoState.status : 'connecting';
  const dhtHasValues = Number.isFinite(currentSensor?.temperature) && Number.isFinite(currentSensor?.humidity);
  const dhtMeasuredAt = Number.isFinite(currentSensor?.environmentMeasuredAt)
    ? currentSensor.environmentMeasuredAt : null;
  const dhtAge = dhtMeasuredAt === null ? null : Date.now() - dhtMeasuredAt;
  const dhtFresh = dhtHasValues && dhtAge !== null && dhtAge >= 0 && dhtAge <= 5000;
  const dhtStatus = !dhtHasValues ? '측정값 없음' : dhtAge === null || dhtAge < 0
    ? '측정 시각 미확인' : dhtFresh ? '최근 측정' : '오래된 측정';

  useEffect(() => {
    setSensorData(null);
    setLastSensorAt(null);
    setVideoState(null);
    if (!currentZone?.robotId) return undefined;
    let cancelled = false;
    let requestInFlight = false;
    const controller = new AbortController();
    const token = localStorage.getItem('token');
    const loadSensor = async () => {
      if (requestInFlight) return;
      requestInFlight = true;
      try {
        const response = await fetch(
          `${API_URL}/sensors/latest/${encodeURIComponent(currentZone.robotId)}`,
          {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            signal: controller.signal,
          }
        );
        if (response.status === 204) {
          if (!cancelled) { setSensorData(null); setLastSensorAt(null); }
          return;
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (cancelled) return;
        const measuredAt = parseSensorTimestamp(data?.measuredAt ?? data?.timestamp);
        if (!data || String(data.robotId || '').toLowerCase() !== String(currentZone.robotId).toLowerCase()
            || (Object.hasOwn(data, 'missionId') && String(data.missionId) !== String(currentMission.id))
            || !measuredAt) {
          setSensorData(null);
          setLastSensorAt(null);
          return;
        }
        setSensorData({ ...data, scopeKey });
        setLastSensorAt(measuredAt);
      } catch (error) {
        if (!cancelled) setLastSensorAt(null);
        if (error.name !== 'AbortError') console.error('관리자 센서 조회 실패:', error);
      } finally {
        requestInFlight = false;
      }
    };
    void loadSensor();
    const interval = setInterval(loadSensor, 1000);
    return () => {
      cancelled = true;
      controller.abort();
      clearInterval(interval);
    };
  }, [currentZone?.robotId, currentMission?.id, scopeKey]);

  // 미션이 변경되면 선택되어 있던 구역 초기화
  const handleMissionChange = (e) => {
    setSelectedMissionId(e.target.value);
    setSelectedZoneId('');
  };

  // 전체화면 토글 기능
  const toggleFullscreen = () => {
    if (!videoWrapperRef.current) return;
    if (!document.fullscreenElement) {
      videoWrapperRef.current.requestFullscreen().catch(err => {
        alert(`전체화면 변환 실패: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  return (
    <div className="relative flex min-h-[calc(100vh-80px)] flex-col overflow-hidden bg-ares-bg p-8">
      <WebBackground />

      <div className="relative z-1 flex flex-1 flex-col">

        {/* ─── 헤더 ─── */}
        <div className="mb-6 flex items-end justify-between border-b border-white/10 pb-5">
          <div>
            <span className="mb-2 inline-flex items-center gap-[7px] font-mono text-[10px] font-medium tracking-[2px] text-mint">
              <span className="inline-block size-[7px] rounded-full bg-mint shadow-[0_0_8px_rgba(0,215,204,0.7)] animate-heartbeat" />
              COMMAND CENTER
            </span>
            <h2 className="mb-1.5 text-[26px] font-extrabold tracking-[-0.5px] text-ares-text">종합 관제 대시보드</h2>
            <p className="font-mono text-[13px] text-ares-text/60">
              <span className="mr-1 text-mint">&gt;</span> 미션 및 구역을 지정 후 실시간으로 모니터링하세요.
              <span className="text-mint animate-blink">_</span>
            </p>
          </div>

          <div className={`${PANEL} flex flex-col justify-center rounded-[10px] px-5 py-2.5 text-right`}>
            <span className="mb-0.5 font-mono text-[10px] font-bold tracking-[1px] text-ares-text/40">SYSTEM TIME</span>
            <strong className="font-mono text-lg text-mint">{currentTime}</strong>
          </div>
        </div>

        {/* ─── 작업 영역 ─── */}
        <div className="flex flex-1 items-stretch gap-6">

          {/* 좌측 패널 */}
          <div className="flex w-[360px] min-w-[360px] flex-col gap-5">
            <div className={`${PANEL} relative overflow-hidden p-6`}>
              <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />
              <h3 className={SECTION_TITLE}>관제 대상 필터링</h3>

              <div className="mb-4 flex flex-col gap-1.5">
                <label className={LABEL}>진행 중인 미션 선택</label>
                <select value={selectedMissionId} onChange={handleMissionChange} className={SELECT}>
                  <option value=""> 미션을 선택하세요 </option>
                  {activeMissions.map(m => (
                    <option key={m.id} value={m.id}>{m.sido} {m.sigungu} {m.dong}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className={LABEL}>관리자 진입 구역 선택 ({activeZones.length}개 활성)</label>
                <select
                  value={selectedZoneId}
                  onChange={(e) => {
                    setSelectedZoneId(e.target.value);
                  }}
                  disabled={!selectedMissionId}
                  className={SELECT}
                >
                  <option value=""> 관제 구역을 선택하세요 </option>
                  {activeZones.map(z => (
                    <option key={z.id} value={z.id}>{z.zoneName} [{z.operator} 관리자]</option>
                  ))}
                </select>
              </div>
            </div>

            {currentZone ? (
              <div className={`${PANEL} p-6`}>
                <h3 className={SECTION_TITLE}>현장 실시간 데이터</h3>
                <MetaRow label="담당 관리자" value={`${currentZone.operator} 관리자`} />
                <MetaRow label="현재 온도" value={`${dhtFresh ? formatSensorNumber(currentSensor.temperature) : '-'}°C`} />
                <MetaRow label="현재 습도" value={`${dhtFresh ? formatSensorNumber(currentSensor.humidity) : '-'}%`} />
                <MetaRow label="온습도 신선도" value={dhtStatus} />
                <MetaRow label="가스 센서" value={`${formatSensorNumber(currentSensor?.gas?.level)} ${currentSensor?.gas?.unit || 'raw'}`} />
                <MetaRow
                  label="통신 상태"
                  value={
                    <span className="inline-flex items-center gap-1.5">
                      <span className={`inline-block size-1.5 rounded-full ${sensorFresh ? 'bg-safe animate-heartbeat' : 'bg-ares-text/30'}`} />
                      {sensorFresh ? '수신 중' : '미수신'}
                    </span>
                  }
                  valueClass={sensorFresh ? 'text-safe' : 'text-ares-text/45'}
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/2 px-6 py-8 text-center font-mono text-[13px] leading-relaxed text-ares-text/40">
                미션과 구역을 선택하시면 실시간 원격 진단 스탯 데이터 가이드가 이곳에 출력됩니다.
              </div>
            )}
          </div>

          {/* 메인 스트림 영역 */}
          <div className={`${PANEL} relative flex flex-1 overflow-hidden`}>
            {currentZone ? (
              <div className="relative flex min-h-[540px] w-full flex-1 flex-col bg-black" ref={videoWrapperRef}>
                {/* 상단 오버레이 */}
                <div className="absolute inset-x-5 top-5 z-2 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className={`${OVERLAY_TAG} inline-flex items-center gap-1.5 border border-danger/50 bg-danger/15 text-danger`}>
                      <span className="inline-block size-1.5 rounded-full bg-danger animate-heartbeat" />
                      {videoStatus === 'connected' ? 'LIVE' : videoStatus === 'error' ? '영상 오류' : '연결 중'}
                    </span>
                    <span className={`${OVERLAY_TAG} border border-white/10 bg-black/50 font-medium text-ares-text`}>
                      {currentMission?.sido} {currentMission?.sigungu} {currentMission?.dong} ➔ {currentZone.zoneName}
                    </span>
                  </div>
                  <span className="rounded-md border border-mint/40 bg-black/50 px-2.5 py-1.5 font-mono text-xs font-bold text-mint">
                    {isFullscreen ? "FHD" : "HD"}
                  </span>
                </div>

                {/* 실시간 영상 */}
                <div className="relative flex w-full flex-1 flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle,#1a2024_0%,#070709_100%)]">
                  {currentZone.robotId && videoStatus !== 'error' ? (
                    <AuthenticatedMjpeg
                      key={scopeKey}
                      robotId={currentZone.robotId}
                      alt={`${currentZone.robotId} 실시간 영상`}
                      onConnected={() => {
                        if (scopeKeyRef.current === scopeKey) setVideoState({ scopeKey, status: 'connected' });
                      }}
                      onError={(error) => {
                        if (scopeKeyRef.current !== scopeKey) return;
                        console.error('관리자 영상 스트림 연결 실패:', error);
                        setVideoState({ scopeKey, status: 'error' });
                      }}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <>
                      <div className="pointer-events-none absolute size-40 rounded-full border border-danger/30" />
                      <h3 className="relative font-mono text-lg font-bold tracking-[0.5px] text-danger">
                        카메라 스트림에 연결할 수 없습니다.
                      </h3>
                      {currentZone.robotId && <button type="button" onClick={() => setVideoState(null)}
                        className="relative mt-4 rounded-lg border border-mint/40 px-4 py-2 text-mint">
                        영상 다시 연결
                      </button>}
                    </>
                  )}
                </div>

                {/* 전체화면 버튼 */}
                <div className={`absolute z-10 ${isFullscreen ? 'bottom-10 right-10' : 'bottom-6 right-6'}`}>
                  <button
                    className="flex cursor-pointer items-center gap-2 rounded-2xl border border-white/10 bg-black/70 px-5 py-3 font-bold text-ares-text backdrop-blur-sm transition-all duration-200 hover:scale-105 hover:border-mint hover:bg-mint/20 hover:text-mint"
                    onClick={toggleFullscreen}
                  >
                    {isFullscreen ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7" /></svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-16 text-center">
                <div className="mb-5 size-12 rounded-full border-[3px] border-white/10 border-t-mint animate-spin" />
                <h3 className="mb-2 text-lg font-bold text-ares-text">실시간 분석 대상 피드가 지정되지 않았습니다.</h3>
                <p className="max-w-[400px] font-mono text-[13px] leading-relaxed text-ares-text/45">
                  좌측 컨트롤 패널에서 관제 모니터링할 미션과 구역 노드를 차례로 선택해 주십시오.
                </p>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

export default AdminControl;