import React, { useState, useEffect, useRef } from 'react';
import SockJs from 'sockjs-client';
import { Client } from '@stomp/stompjs';
import RobotController from '../components/RobotController';
import { useNavigate } from '../router-hooks';
import { useMissions } from '../context/MissionContext';
import { API_URL, BACKEND_URL } from '../config';
import AuthenticatedMjpeg from '../components/AuthenticatedMjpeg';
import DeadReckoningMap from '../components/DeadReckoningMap';
import { formatSensorNumber, getPostureDiagnostic, isSensorTimestampFresh, parseSensorTimestamp } from '../utils/sensors';
import { parseDetectionConfidence } from '../utils/survivors';
import WebBackground from '../components/WebBackground';

// SAFE direction changes can require 55 neutral-transition frames followed by
// the first acknowledged movement frame. With 80 ms holds and 250 ms ACK waits
// this accounts for 18.48 s, excluding transport/scheduling overhead. Movement
// APPLIED does not wait for a full gait cycle; STOP confirms full alignment.
// Keep this timeout below Spring's 30-second receipt TTL and fail closed.
const COMMAND_RESULT_TIMEOUT_MS = 20_000;
const ALERT_FRESHNESS_MS = 30_000;

// ─── 공통 스타일 ──────────────────────────────────────────
const PANEL = 'rounded-2xl border border-white/8 bg-ares-panel backdrop-blur-[10px] shadow-[0_12px_32px_rgba(0,0,0,0.35)]';
const SECTION_LABEL = 'font-mono text-[10px] font-bold uppercase tracking-[2px] text-mint/80';
const CARD_TITLE = 'mt-1 mb-4 text-base font-bold text-ares-text';
const ROW = 'flex items-center justify-between gap-3 border-b border-white/5 py-2.5 text-[13px] last:border-b-0';
const ROW_LABEL = 'text-ares-text/55';
const ROW_VALUE = 'font-mono font-bold text-ares-text';
const ZONE_BTN = 'inline-flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2.5 font-mono text-xs font-bold transition-colors duration-200';

// 명령 결과 메시지 색상
const CONTROL_TONE = {
  success: 'border-safe/40 bg-safe/10 text-safe',
  error: 'border-danger/40 bg-danger/10 text-danger',
  pending: 'border-warning/40 bg-warning/10 text-warning',
  info: 'border-mint/40 bg-mint/10 text-mint',
};

// status_tag / text_green / text_red 는 스타일용이 아니라 테스트가 요소를 찾는 표식
function StatusTag({ label, value, tone = 'text-ares-text', marker = '' }) {
  return (
    <div className="status_tag flex flex-col gap-1 rounded-lg border border-white/6 bg-white/3 px-3 py-2.5">
      <span className="font-mono text-[10px] font-bold tracking-[1px] text-ares-text/45">{label}</span>
      <strong className={`${marker} font-mono text-[13px] ${tone}`.trim()}>{value}</strong>
    </div>
  );
}

function mergeControlStatus(current, incoming) {
  if (!incoming) return current;
  const sameCommand = Boolean(current?.commandId)
    && current.commandId === incoming.commandId;
  const currentTerminal = current?.type === 'success' || current?.type === 'error';
  if (sameCommand && currentTerminal && incoming.type === 'pending') return current;
  return incoming;
}

function Monitoring({ isLive, startStream, stopStream, selection, resetSelection }) {
  const navigate = useNavigate();
  const [streamState, setStreamState] = useState(null);
  const [retryId, setRetryId] = useState(0);

  const [isFull, setIsFull] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());
  const [sensorConnected, setSensorConnected] = useState(false);
  const [lastSensorAt, setLastSensorAt] = useState(null);
  const [sensorConnectionError, setSensorConnectionError] = useState('');
  const [lastSensorRobotId, setLastSensorRobotId] = useState('');
  const [latestAlert, setLatestAlert] = useState(null);
  const [controlStatus, setControlStatus] = useState(null);
  const lastMessageKeyRef = useRef('');
  const lastAlertRef = useRef({ detectedAt: 0, eventId: '' });
  const lastStatusAtRef = useRef(0);
  const sensorConnectedRef = useRef(false);
  const lastSensorAtRef = useRef(null);
  const [robotStatus, setRobotStatus] = useState(null);
  const sensorScopeKey = JSON.stringify([
    selection?.robotId ?? '', selection?.missionId ?? '', selection?.zoneId ?? '',
  ]);
  const sensorScopeKeyRef = useRef(sensorScopeKey);
  sensorScopeKeyRef.current = sensorScopeKey;
  const currentStream = streamState?.scopeKey === sensorScopeKey
    && streamState?.retryId === retryId ? streamState : null;
  const isImgError = currentStream?.status === 'error';
  const cameraConnected = isLive && currentStream?.status === 'connected';

  const [sensorData, setSensorData] = useState({});

  // ─── 로직은 main 코드와 동일 ───
  useEffect(() => {
    if (!latestAlert) return undefined;
    const detectedAt = parseSensorTimestamp(latestAlert.timestamp ?? latestAlert.detectedAt);
    const remaining = detectedAt
      ? Math.max(0, ALERT_FRESHNESS_MS - (Date.now() - detectedAt.getTime()))
      : 0;
    const timer = window.setTimeout(() => setLatestAlert(null), remaining);
    return () => window.clearTimeout(timer);
  }, [latestAlert]);

  useEffect(() => {
    if (controlStatus?.type !== 'pending') return undefined;
    const pendingCommandId = controlStatus.commandId;
    const timer = window.setTimeout(() => {
      window.dispatchEvent(new Event('ares:stop-robot-control'));
      setControlStatus((current) => {
        if (current?.type !== 'pending' || current.commandId !== pendingCommandId) {
          return current;
        }
        return { type: 'error', commandId: pendingCommandId,
          message: '로봇의 명령 적용 확인이 시간 내 도착하지 않았습니다. 안전 정지를 요청했습니다.' };
      });
    }, COMMAND_RESULT_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [controlStatus?.type, controlStatus?.commandId]);

  const {missions} = useMissions();

  const applySensorData = (data, expectedRobotId, expectedScopeKey) => {
    if (!data || typeof data !== 'object') return false;
    const receivedRobotId = String(data.robotId || '').trim();
    const expectedMissionId = JSON.parse(expectedScopeKey)[1];
    if ((Object.hasOwn(data, 'missionId') && expectedMissionId !== ''
          && String(data.missionId) !== String(expectedMissionId))
        || sensorScopeKeyRef.current !== expectedScopeKey
        || receivedRobotId.toLowerCase() !== String(expectedRobotId).toLowerCase()) {
      return false;
    }
    const measuredAt = parseSensorTimestamp(data.measuredAt ?? data.timestamp);
    if (!measuredAt) return false;
    const currentMeasuredAt = lastSensorAtRef.current;
    if (currentMeasuredAt && measuredAt.getTime() <= currentMeasuredAt.getTime()) {
      return false;
    }
    lastSensorAtRef.current = measuredAt;
    setLastSensorAt(measuredAt);
    setLastSensorRobotId(receivedRobotId);
    setSensorData({
      robotId: receivedRobotId,
      scopeKey: expectedScopeKey,
      measuredAt: measuredAt.getTime(),
      environmentMeasuredAt: data.environmentMeasuredAt,
      temperature: data.temperature,
      humidity: data.humidity,
      gasLevel: data.gas?.level,
      gasUnit: data.gas?.unit,
      posX: data.position?.posX,
      posY: data.position?.posY,
      heading: data.position?.heading,
      frontDistance: data.frontDistance,
      speed: data.speed,
      obstacleWarning: data.obstacleWarning,
      // posture is one coherent snapshot. Never retain a previous ACTIVE state
      // when a new legacy/fault payload omits it.
      posture: data.posture && typeof data.posture === 'object' ? data.posture : null,
    });
    return true;
  };

  const applyRobotStatus = (data, expectedRobotId, expectedScopeKey) => {
    if (sensorScopeKeyRef.current !== expectedScopeKey
        || data?.type !== 'ROBOT_STATUS'
        || String(data.robotId || '').trim().toLowerCase()
          !== String(expectedRobotId).trim().toLowerCase()) return false;
    const statusAt = Number(data.receivedAt ?? data.reportedAt ?? 0);
    if (Number.isFinite(statusAt) && statusAt > 0) {
      if (statusAt < lastStatusAtRef.current) return false;
      lastStatusAtRef.current = statusAt;
    }
    setRobotStatus(data);
    return true;
  };

  const currentMission = missions.find(m => m.id === selection.missionId || m.id === Number(selection.missionId));
  const currentZone = currentMission?.zones?.find(z => Number(z.id) === Number(selection.zoneId));
  const dhtHasValues = Number.isFinite(sensorData.temperature) && Number.isFinite(sensorData.humidity);
  const dhtMeasuredAt = Number.isFinite(sensorData.environmentMeasuredAt)
    ? sensorData.environmentMeasuredAt : null;
  const dhtAge = dhtMeasuredAt === null ? null : Date.now() - dhtMeasuredAt;
  const dhtFresh = dhtHasValues && dhtAge !== null && dhtAge >= 0 && dhtAge <= 5000;
  const dhtStatus = !dhtHasValues ? '측정값 없음' : dhtAge === null || dhtAge < 0
    ? '측정 시각 미확인' : dhtFresh ? '최근 측정' : '오래된 측정';
  const sensorFresh = isSensorTimestampFresh(lastSensorAt);
  const movementReady = sensorFresh
    && sensorConnected
    && robotStatus?.status === 'ONLINE'
    && robotStatus?.hardwareReady === true;
  const postureDiagnostic = getPostureDiagnostic(sensorData.posture, lastSensorAt);
  const latestAlertConfidence = parseDetectionConfidence(latestAlert?.detectionConfidence);
  const [logs, setLogs] = useState(()=>{
      const logSave = sessionStorage.getItem("ares_logs");
      try {
        return logSave ? JSON.parse(logSave) : [];
      } catch {
        sessionStorage.removeItem("ares_logs");
        return [];
      }
    })

  useEffect(() => {
    sessionStorage.setItem('ares_logs', JSON.stringify(logs));
    localStorage.removeItem('ares_logs');
    localStorage.removeItem('ares_log');
  }, [logs]);

  const startCamera = () => {
    setStreamState(null);
    setRetryId((current) => current + 1);
    startStream();
  };

  const retryCamera = () => {
    setStreamState(null);
    setRetryId((current) => current + 1);
  };

  const stopCamera = () => {
    setStreamState(null);
    stopStream();
  };

  // 시계 업데이트 및 ESC 키 감지
  useEffect(() => {
    // 1. 시계 타이머 설정
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);

    // 2. ESC 키 이벤트 핸들러
    const handleEsc = (event) => {
      if (event.key === 'Escape' || event.keyCode === 27) {
        setIsFull(false);
      }
    };

    window.addEventListener('keydown', handleEsc);

    const robotId = String(selection?.robotId || '').trim();
    if (!robotId) return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', handleEsc);
    };
    let disposed = false;
    const isCurrentConnection = () => !disposed && sensorScopeKeyRef.current === sensorScopeKey;
    sensorConnectedRef.current = false;
    setSensorConnected(false);
    setSensorConnectionError('');
    lastMessageKeyRef.current = '';
    const normalizedRobotId = robotId.toLowerCase();
    const sensorTopic = `/topic/sensors/${robotId}`;
    const alertTopic = `/topic/alert/${robotId}`;
    const statusTopic = `/topic/status/${robotId}`;

    const handleSensorMessage = (message) => {
      if (!isCurrentConnection()) return;
      try {
        const data = JSON.parse(message.body);
        if (!data || typeof data !== 'object') return;
        const receivedRobotId = String(data.robotId || '').trim();
        if (receivedRobotId.toLowerCase() !== normalizedRobotId) {
          return;
        }

        const messageKey = `${receivedRobotId}:${data.timestamp || message.body}`;
        if (lastMessageKeyRef.current === messageKey) {
          return;
        }
        lastMessageKeyRef.current = messageKey;

        applySensorData(data, robotId, sensorScopeKey);
      } catch (error) {
        setSensorConnectionError('센서 JSON 처리 실패');
        console.error('센서 WebSocket 메시지 처리 실패:', error, message.body);
      }
    };

    const handleAlertMessage = (message) => {
      if (!isCurrentConnection()) return;
      try {
        const data = JSON.parse(message.body);
        if (!data || String(data.robotId || '').toLowerCase() !== normalizedRobotId) return;
        const expectedMissionId = JSON.parse(sensorScopeKey)[1];
        if (Object.hasOwn(data, 'missionId') && expectedMissionId !== ''
            && String(data.missionId) !== String(expectedMissionId)) return;
        const detectedAt = parseSensorTimestamp(data.timestamp ?? data.detectedAt);
        if (!detectedAt) return;
        const detectedAtMs = detectedAt.getTime();
        const ageMs = Date.now() - detectedAtMs;
        const eventId = typeof data.eventId === 'string' ? data.eventId : '';
        const previous = lastAlertRef.current;
        if (ageMs < -5000 || ageMs >= ALERT_FRESHNESS_MS
            || detectedAtMs < previous.detectedAt
            || (detectedAtMs === previous.detectedAt
              && (!eventId || eventId === previous.eventId))) return;
        lastAlertRef.current = { detectedAt: detectedAtMs, eventId };
        setLatestAlert(data);
      } catch (error) {
        console.error('사람 탐지 WebSocket 메시지 처리 실패:', error);
      }
    };

    const handleStatusMessage = (message) => {
      if (!isCurrentConnection()) return;
      try {
        const data = JSON.parse(message.body);
        if (!data || String(data.robotId || '').toLowerCase() !== normalizedRobotId) return;
        if (data.type === 'ROBOT_STATUS') {
          applyRobotStatus(data, robotId, sensorScopeKey);
          return;
        }
        if (data.type === 'COMMAND_RESULT') {
          setControlStatus((current) => {
            if (!isCurrentConnection()) return current;
            if (current?.emergencyStop) return current;
            // Replacing an unfinished direction with a new direction or STOP
            // intentionally cancels its receipt. It must not stop the new input.
            if (data.status === 'FAILED' && data.reason === 'SUPERSEDED') {
              if (current?.commandId !== data.commandId) return current;
              return { type: 'info', commandId: data.commandId,
                message: '이전 조작이 새 명령으로 교체되었습니다.' };
            }
            if (data.status === 'FAILED') {
              if (String(data.gait || '').toUpperCase() !== 'STOP') {
                window.dispatchEvent(new Event('ares:stop-robot-control'));
              }
              return mergeControlStatus(current, { type: 'error', commandId: data.commandId,
                message: `로봇 명령 적용 실패${data.reason ? `: ${data.reason}` : ''}` });
            }
            if (current?.commandId && data.commandId !== current.commandId) return current;
            if (data.status === 'APPLIED') {
              return mergeControlStatus(current, { type: 'success', commandId: data.commandId,
                message: 'Arduino가 로봇 명령 프레임을 적용했습니다.' });
            }
            return mergeControlStatus(current, { type: 'pending', commandId: data.commandId,
              message: 'Raspberry Pi가 명령을 수신했습니다.' });
          });
        }
      } catch (error) {
        console.error('로봇 상태 WebSocket 메시지 처리 실패:', error);
      }
    };

    const stompClient = new Client({
      webSocketFactory: () => new SockJs(`${BACKEND_URL}/ws`),
      connectHeaders: {
        Authorization: `Bearer ${localStorage.getItem('token') || ''}`
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        if (!isCurrentConnection()) return;
        sensorConnectedRef.current = true;
        setSensorConnected(true);
        setSensorConnectionError('');
        stompClient.subscribe(sensorTopic, handleSensorMessage);
        stompClient.subscribe(alertTopic, handleAlertMessage);
        stompClient.subscribe(statusTopic, handleStatusMessage);
      },
      onStompError: (frame) => {
        if (!isCurrentConnection()) return;
        window.dispatchEvent(new Event('ares:stop-robot-control'));
        sensorConnectedRef.current = false;
        setSensorConnected(false);
        setSensorConnectionError(frame.headers.message || 'STOMP 오류');
        console.error('STOMP 서버 오류:', frame.headers, frame.body);
      },
      onWebSocketError: (error) => {
        if (!isCurrentConnection()) return;
        window.dispatchEvent(new Event('ares:stop-robot-control'));
        sensorConnectedRef.current = false;
        setSensorConnected(false);
        setSensorConnectionError(`WebSocket 연결 실패: ${BACKEND_URL}/ws`);
        console.error(`WebSocket 연결 실패 (${BACKEND_URL}/ws):`, error);
      },
      onWebSocketClose: () => {
        if (!isCurrentConnection()) return;
        window.dispatchEvent(new Event('ares:stop-robot-control'));
        sensorConnectedRef.current = false;
        setSensorConnected(false);
      },
    });

    stompClient.activate();

    return () => {
      disposed = true;
      sensorConnectedRef.current = false;
      clearInterval(timer);
      window.removeEventListener('keydown', handleEsc);
      void stompClient.deactivate();
    };
  }, [selection?.robotId, sensorScopeKey]);

  useEffect(() => {
    const robotId = String(selection?.robotId || '').trim();
    if (!robotId) return undefined;
    const token = localStorage.getItem('token');
    const controller = new AbortController();
    let requestInFlight = false;

    setStreamState(null);
    setLastSensorAt(null);
    lastSensorAtRef.current = null;
    setLastSensorRobotId('');
    setLatestAlert(null);
    lastAlertRef.current = { detectedAt: 0, eventId: '' };
    lastStatusAtRef.current = 0;
    setControlStatus(null);
    setRobotStatus(null);
    setSensorData({});

    const fetchRobotStatus = async () => {
      try {
        const response = await fetch(
          `${API_URL}/robots/${encodeURIComponent(robotId)}/status`,
          { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: controller.signal }
        );
        if (!response.ok) return;
        const data = await response.json();
        if (!controller.signal.aborted) applyRobotStatus(data, robotId, sensorScopeKey);
      } catch (error) {
        if (error.name !== 'AbortError') console.error('로봇 상태 snapshot 조회 실패:', error);
      }
    };

    const fetchLatestSensor = async () => {
      const latest = lastSensorAtRef.current;
      if (sensorConnectedRef.current && isSensorTimestampFresh(latest)) return;
      if (requestInFlight) return;
      requestInFlight = true;
      try {
        const response = await fetch(`${API_URL}/sensors/latest/${encodeURIComponent(robotId)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        });
        if (response.status === 204) return;
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        if (!controller.signal.aborted) applySensorData(data, robotId, sensorScopeKey);
      } catch (error) {
        if (error.name !== 'AbortError') console.error('최신 센서값 조회 실패:', error);
      } finally {
        requestInFlight = false;
      }
    };

    void fetchLatestSensor();
    void fetchRobotStatus();
    const interval = setInterval(fetchLatestSensor, 5000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [selection?.robotId, sensorScopeKey]);

  const toggleFullScreen = () => {
    setIsFull(!isFull);
  };

  const handleAbortZone = async () => {
    if (!selection?.zoneId) {
      alert("선택된 구역 정보가 없습니다.");
      return;
    }

    if (!window.confirm("현재 구역 탐색을 중단하시겠습니까?\n(로봇 해제 후 다시 선택 및 재개가 가능합니다.)")) {
      return;
    }

    window.dispatchEvent(new Event('ares:stop-robot-control'));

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

    window.dispatchEvent(new Event('ares:stop-robot-control'));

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

  const connectionLabel = cameraConnected ? "영상 수신 중" : isLive && isImgError ? "영상 수신 중단" : isLive ? "연결 중..." : "연결 끊김";

  return (
    <div className="relative min-h-[calc(100vh-80px)] overflow-hidden bg-ares-bg px-5 pb-24 pt-8 lg:px-10">
      <WebBackground />

      {/* z-index를 주지 않아야 전체화면 영상이 헤더 위로 올라감 */}
      <div className="relative mx-auto flex max-w-[1400px] flex-col gap-6">

        {/* ─── 상단 상태 바 ─── */}
        <div className={`${PANEL} relative flex flex-col gap-4 overflow-hidden border-mint/25 px-6 py-5 xl:flex-row xl:items-center xl:justify-between`}>
          <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />

          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 font-mono text-sm">
            <h2 className="inline-flex items-center gap-2 text-lg font-extrabold tracking-[1px] text-mint">
              <span className="inline-block size-[7px] rounded-full bg-mint shadow-[0_0_8px_rgba(0,215,204,0.7)] animate-heartbeat" />
              ROBOT : {selection?.robotId}
            </h2>
            <span className="text-ares-text/70">
              | MISSION : {currentMission ? currentMission.description : "미션 정보 없음"}
            </span>
            <span className="text-safe">
              | ZONE : {currentZone ? currentZone.zoneName : "구역 정보 없음"}
            </span>
          </div>

          <div className="flex shrink-0 gap-2">
            <button onClick={handleAbortZone} className={`${ZONE_BTN} border-warning/45 bg-warning/10 text-warning hover:bg-warning/20`}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <rect x="5" y="3" width="4" height="18" rx="1"/>
                <rect x="15" y="3" width="4" height="18" rx="1"/>
              </svg>
              구역 탐색 중단
            </button>
            <button onClick={handleCompleteZone} className={`${ZONE_BTN} border-safe/45 bg-safe/10 text-safe hover:bg-safe/20`}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              구역 탐색 종료
            </button>
          </div>
        </div>

        {/* ─── 실시간 경고 (상태 바 아래 인라인 배너) ─── */}
        {(sensorData.obstacleWarning || latestAlert) && (
          <div className="flex flex-col gap-2 sm:flex-row" role="alert" aria-live="assertive">
            {sensorData.obstacleWarning && (
              <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-warning/50 bg-warning/10 px-4 py-3 font-mono text-xs font-bold text-warning">
                <span className="inline-block size-2 shrink-0 rounded-full bg-warning animate-blink" />
                전방 장애물이 20cm 이내에 감지되었습니다.
              </div>
            )}
            {latestAlert && (
              <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-danger/50 bg-danger/10 px-4 py-3 font-mono text-xs font-bold text-danger shadow-[0_0_24px_rgba(255,77,109,0.15)]">
                <span className="inline-block size-2 shrink-0 rounded-full bg-danger animate-heartbeat" />
                <span className="flex-1">
                  사람 탐지 — 신뢰도 {latestAlertConfidence !== null
                    ? `${formatSensorNumber(latestAlertConfidence * 100)}%` : '정보 없음'}
                </span>
                <button
                  type="button"
                  onClick={() => setLatestAlert(null)}
                  aria-label="사람 탐지 알림 닫기"
                  className="flex size-6 cursor-pointer items-center justify-center rounded-full text-base text-danger/80 transition-colors duration-200 hover:bg-danger/15 hover:text-danger"
                >
                  ×
                </button>
              </div>
            )}
          </div>
        )}

        {/* ─── 영상 + 센서 ─── */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">

          {/* 영상 */}
          <div
            className={
              isFull
                ? 'video_main fullscreen fixed inset-0 z-2000 flex flex-col bg-black'
                : `${PANEL} relative flex aspect-video flex-col overflow-hidden`
            }
          >
            {/* 상단 오버레이 */}
            <div className="absolute inset-x-4 top-4 z-2 flex items-center justify-between">
              <span
                className={`rounded-full border px-3 py-1.5 font-mono text-[11px] font-bold backdrop-blur-sm ${
                  cameraConnected ? 'border-danger/50 bg-danger/15 text-danger' : 'border-white/15 bg-black/50 text-ares-text/60'
                }`}
              >
                {cameraConnected ? "영상 수신 ●" : "STANDBY ○"}
              </span>
              <span className={`rounded-full border border-white/10 bg-black/50 px-3 py-1.5 font-mono text-[11px] font-bold backdrop-blur-sm ${
                cameraConnected ? 'text-safe' : 'text-warning'
              }`}>
                ● {connectionLabel}
              </span>
            </div>

            {/* 영상 본문 */}
            <div className="flex w-full flex-1 items-center justify-center bg-black">
              {isLive ? (
                !isImgError ? (
                  <AuthenticatedMjpeg
                    key={sensorScopeKey}
                    robotId={selection?.robotId}
                    active={isLive}
                    retryKey={retryId}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    onConnected={() => {
                      if (sensorScopeKeyRef.current === sensorScopeKey)
                        setStreamState({ scopeKey: sensorScopeKey, retryId, status: 'connected' });
                    }}
                    onError={(error) => {
                      console.error('인증 영상 스트림 연결 실패:', error);
                      if (sensorScopeKeyRef.current === sensorScopeKey)
                        setStreamState({ scopeKey: sensorScopeKey, retryId, status: 'error', message: error.message });
                    }}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 px-6 text-center">
                    <p className="font-mono text-sm font-bold text-danger">⚠️ 카메라 연결을 확인하세요</p>
                    <span className="font-mono text-xs text-ares-text/50">{currentStream?.message || '로봇 영상 서버 또는 접근 설정을 확인하세요.'}</span>
                    <button
                      onClick={retryCamera}
                      className="mt-3 cursor-pointer rounded-lg border border-mint/40 px-4 py-2 font-mono text-xs font-bold text-mint transition-colors duration-200 hover:bg-mint/10"
                    >
                      다시 시도
                    </button>
                  </div>
                )
              ) : (
                <div className="flex flex-col items-center gap-4 px-6 text-center">
                  <div className="flex size-14 items-center justify-center rounded-full border border-mint/25 bg-mint/6 text-mint/70">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M23 7l-7 5 7 5V7z" /><rect x="1" y="5" width="15" height="14" rx="2" />
                    </svg>
                  </div>
                  <p className="font-mono text-[13px] text-ares-text/45">현장 카메라가 비활성화 상태입니다.</p>
                  <button
                    onClick={startCamera}
                    className="cursor-pointer rounded-[10px] bg-mint px-6 py-3 font-mono text-sm font-bold uppercase tracking-[1.5px] text-white transition-colors duration-200 hover:bg-mint-hover"
                  >
                    모니터링 시작
                  </button>
                </div>
              )}
            </div>

            {/* 하단 바 */}
            <div className="flex items-center justify-between gap-3 border-t border-white/8 bg-black/60 px-4 py-2.5 backdrop-blur-sm">
              <span className="font-mono text-[11px] text-ares-text/55">관제 화면 시각 | {currentTime}</span>

              <div className="flex items-center gap-3">
                {isLive && (
                  <button
                    onClick={stopCamera}
                    className="cursor-pointer rounded-md border border-danger/45 bg-danger/10 px-2.5 py-1.5 font-mono text-[11px] font-bold text-danger transition-colors duration-200 hover:bg-danger/20"
                  >
                    카메라 연결종료
                  </button>
                )}
                <button
                  aria-label={isFull ? "전체화면 닫기" : "영상 전체화면"}
                  aria-pressed={isFull}
                  onClick={toggleFullScreen}
                  className="flex cursor-pointer items-center gap-1.5 rounded-md border border-white/10 p-1.5 text-ares-text/70 transition-colors duration-200 hover:border-mint hover:text-mint"
                >
                  {isFull ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7" /></svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* 센서 */}
          <div className={`${PANEL} flex flex-col p-5`}>
            <p className={SECTION_LABEL}>Sensor Data</p>
            <h3 className={CARD_TITLE}>센서 데이터</h3>
            <div className="flex flex-col">
              <div className={ROW}>
                <span className={ROW_LABEL}>온도</span>
                <strong className={ROW_VALUE}>{dhtFresh ? formatSensorNumber(sensorData.temperature) : '-'}°C</strong>
              </div>
              <div className={ROW}>
                <span className={ROW_LABEL}>습도</span>
                <strong className={ROW_VALUE}>{dhtFresh ? formatSensorNumber(sensorData.humidity) : '-'}%</strong>
              </div>
              <div className={ROW}>
                <span className={ROW_LABEL}>온습도 상태</span>
                <span className={`font-mono text-xs ${dhtFresh ? 'text-safe' : 'text-ares-text/50'}`}>{dhtStatus}</span>
              </div>
              <div className={`${ROW} flex-wrap`}>
                <span className={ROW_LABEL}>가스 센서</span>
                <span className="font-mono font-bold text-ares-text">{formatSensorNumber(sensorData.gasLevel)} {sensorData.gasUnit || '(단위 미확인)'}</span>
                {sensorData.gasUnit === 'adc' && (
                  <small className="w-full text-right font-mono text-[10px] text-warning/80">
                    보정 전 ADC{[0, 1023].includes(sensorData.gasLevel) ? ' · 측정 범위 끝값' : ''}
                  </small>
                )}
              </div>
              <div className={ROW}>
                <span className={ROW_LABEL}>전방 거리</span>
                <strong className={`${ROW_VALUE} ${sensorData.obstacleWarning ? 'text-warning' : ''}`}>{sensorData.frontDistance ?? '-'} cm</strong>
              </div>
              <div className={ROW}>
                <span className={ROW_LABEL}>Roll</span>
                <strong className={ROW_VALUE}>{formatSensorNumber(sensorData.posture?.roll)}°</strong>
              </div>
              <div className={ROW}>
                <span className={ROW_LABEL}>Pitch</span>
                <strong className={ROW_VALUE}>{formatSensorNumber(sensorData.posture?.pitch)}°</strong>
              </div>
              <div className={ROW}>
                <span className={ROW_LABEL}>보정 Roll</span>
                <strong className={ROW_VALUE}>{formatSensorNumber(sensorData.posture?.appliedRoll)}°</strong>
              </div>
              <div className={ROW}>
                <span className={ROW_LABEL}>보정 Pitch</span>
                <strong className={ROW_VALUE}>{formatSensorNumber(sensorData.posture?.appliedPitch)}°</strong>
              </div>
            </div>

            <div className="mt-5 border-t border-white/8 pt-4">
              <p className={`${SECTION_LABEL} mb-3`}>시스템 상태</p>
              <div className="grid grid-cols-2 gap-2">
                <StatusTag
                  label="모터"
                  value={robotStatus?.hardwareReady === true ? '준비됨' : robotStatus?.status || '정보 없음'}
                  tone={robotStatus?.hardwareReady === true ? 'text-safe' : 'text-ares-text/60'}
                />
                <StatusTag label="센서" value={sensorFresh ? '수신 중' : '미수신'} tone={sensorFresh ? 'text-safe' : 'text-ares-text/60'} />
                <StatusTag
                  label="센서 통신"
                  value={sensorFresh ? "수신 중" : sensorConnected ? "데이터 대기" : "오프라인"}
                  tone={sensorFresh ? 'text-safe' : 'text-danger'}
                  marker={sensorFresh ? 'text_green' : 'text_red'}
                />
                <StatusTag label="카메라" value={cameraConnected ? '연결됨' : '미연결'} tone={cameraConnected ? 'text-safe' : 'text-ares-text/60'} />
                <StatusTag
                  label="IMU"
                  value={postureDiagnostic.imuLabel}
                  tone={postureDiagnostic.fresh && postureDiagnostic.imuLabel === '정상' ? 'text-safe' : 'text-danger'}
                  marker={postureDiagnostic.fresh && postureDiagnostic.imuLabel === '정상' ? 'text_green' : 'text_red'}
                />
                <StatusTag
                  label="자세 보정"
                  value={postureDiagnostic.compensationLabel}
                  tone={postureDiagnostic.compensationActive ? 'text-safe' : 'text-danger'}
                  marker={postureDiagnostic.compensationActive ? 'text_green' : 'text_red'}
                />
              </div>
              {robotStatus?.reason && (
                <p className={`control_status error mt-3 rounded-lg border px-3 py-2 font-mono text-[11px] ${CONTROL_TONE.error}`}>
                  로봇 상태: {robotStatus.reason === 'SAFETY_STOP_REQUIRED'
                    ? '안전 정지 확인이 필요합니다. 긴급 정지를 다시 요청하세요.'
                    : robotStatus.reason}
                </p>
              )}
              {sensorConnectionError && (
                <p className="mt-2 font-mono text-[11px] text-danger">
                  {sensorConnectionError}
                </p>
              )}
              {lastSensorAt && (
                <p className="mt-2 font-mono text-[11px] text-ares-text/45">
                  마지막 수신: {lastSensorRobotId} / {lastSensorAt.toLocaleTimeString()}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ─── 추정 이동 경로 ─── */}
        <DeadReckoningMap
          key={sensorScopeKey}
          sample={sensorData.scopeKey === sensorScopeKey
              && sensorData.robotId?.toLowerCase() === String(selection?.robotId || '').toLowerCase()
            ? {
                measuredAt: sensorData.measuredAt,
                posX: sensorData.posX,
                posY: sensorData.posY,
                heading: sensorData.heading,
              }
            : null}
          fresh={sensorFresh}
        />

        {/* ─── 조종 · 상태 · 로그 ─── */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* 전체화면일 때는 영상 위에 조종 패널을 띄움 */}
          <div
            className={
              isFull
                ? 'fullscreen_control fixed bottom-20 right-6 z-2001 w-[360px] max-w-[calc(100vw-48px)] rounded-2xl border border-mint/30 bg-ares-surface/95 p-5 shadow-[0_24px_48px_rgba(0,0,0,0.6)] backdrop-blur-md'
                : `${PANEL} p-5`
            }
          >
            <p className={SECTION_LABEL}>Robot control</p>
            <h4 className={CARD_TITLE}>로봇 조종</h4>
            <div className="flex flex-col gap-3">
              {selection?.robotId && (
                <RobotController
                  robotId={selection.robotId}
                  disabled={!movementReady}
                  onStatus={(incoming) => setControlStatus(
                    (current) => mergeControlStatus(current, incoming)
                  )}
                />
              )}
              {controlStatus && (
                <p
                  className={`control_status ${controlStatus.type} rounded-lg border px-3 py-2 font-mono text-[11px] leading-relaxed ${CONTROL_TONE[controlStatus.type] || CONTROL_TONE.info}`}
                  role="status"
                >
                  {controlStatus.message}
                </p>
              )}
            </div>
          </div>

          <div className={`${PANEL} p-5`}>
            <p className={SECTION_LABEL}>Robot status</p>
            <h4 className={CARD_TITLE}>로봇 상태</h4>
            <div className="mb-3 flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold ${
                  sensorFresh ? 'border-safe/40 bg-safe/10 text-safe' : 'border-white/15 bg-white/4 text-ares-text/50'
                }`}
              >
                ● {sensorFresh ? "통신 중" : "통신 대기"}
              </span>
            </div>
            <div className="flex flex-col">
              <div className={ROW}>
                <span className={ROW_LABEL}>Pi 추정 좌표</span>
                <strong className={ROW_VALUE}>({formatSensorNumber(sensorData.posX, { digits: 2 })}, {' '}
                  {formatSensorNumber(sensorData.posY, { digits: 2 })}) m</strong>
              </div>
              <div className={ROW}><span className={ROW_LABEL}>이동 속도</span><strong className={ROW_VALUE}>{sensorData.speed ?? '-'} m/s</strong></div>
              <div className={ROW}><span className={ROW_LABEL}>탐색 모드</span><strong className="text-right font-mono text-xs font-bold text-ares-text/80">수동 제어 (Spring/MQTT)</strong></div>
            </div>
          </div>

          <div className={`${PANEL} p-5`}>
            <p className={SECTION_LABEL}>Mission log</p>
            <h4 className={CARD_TITLE}>임무 로그</h4>
            <div className="flex flex-col gap-2">
              <div className={`rounded-lg border-l-2 bg-white/3 px-3 py-2.5 ${isLive ? 'border-mint' : 'border-warning'}`}>
                <p className="text-[13px] text-ares-text/85">
                  {cameraConnected ? "Raspberry Pi 분석 영상 수신 중" : isLive && isImgError ? "분석 영상 수신 중단" : isLive ? "분석 영상 연결 중" : "관제 연결 대기 중"}
                </p>
                <span className="font-mono text-[11px] text-ares-text/40">{currentTime}</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
export default Monitoring;