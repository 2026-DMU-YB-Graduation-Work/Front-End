import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../config';
import { createControlSessionId, isMovementShortcut } from '../utils/control';

const vectorCommand = (x, y) => {
    const magnitude = Math.hypot(x, y);
    if (magnitude === 0) return null;
    return `MOVE_VECTOR:${(x / magnitude).toFixed(3)},${(y / magnitude).toFixed(3)}`;
};

const commandForKeys = (pressedKeys) => {
    const forward = Number(pressedKeys.has('w')) - Number(pressedKeys.has('s'));
    const left = Number(pressedKeys.has('q')) - Number(pressedKeys.has('e'));
    if (forward !== 0 && left === 0) return forward > 0 ? 'WALK' : 'BACKWARD';
    // The camera faces planner -X; camera-left is therefore planner -Y.
    if (forward !== 0 || left !== 0) return vectorCommand(-forward, -left);
    if (pressedKeys.has('a') !== pressedKeys.has('d')) {
        return pressedKeys.has('a') ? 'TURN_LEFT' : 'TURN_RIGHT';
    }
    return null;
};

const ScopedRobotController = ({ robotId, disabled = false, onStatus = () => {} }) => {
    const [stopState, setStopState] = useState(null);
    const stopStateRef = useRef(null);
    const mountedRef = useRef(true);
    useEffect(() => {
        mountedRef.current = true;
        return () => { mountedRef.current = false; };
    }, []);
    const movementDisabled = disabled || stopState !== null;
    const activeCommandRef = useRef(null);
    const heartbeatRef = useRef(null);
    const pressedKeysRef = useRef(new Set());
    const pointersRef = useRef(new Map());
    const issuedAtRef = useRef(0);
    const controlSessionRef = useRef(createControlSessionId());
    const commandIdRef = useRef(null);
    const onStatusRef = useRef(onStatus);
    onStatusRef.current = onStatus;

    const reportError = useCallback((error, extra = {}) => {
        const status = error.response?.status;
        const serverMessage = error.response?.data?.error;
        const stopResult = error.response?.data?.result;
        const message = stopResult === 'TIMEOUT'
            ? '긴급 정지 적용 응답이 도착하지 않아 이동이 잠겼습니다. 로봇 연결 상태를 확인한 뒤 긴급 정지를 다시 요청하세요.'
            : stopResult === 'FAILED'
                ? '로봇이 긴급 정지를 적용하지 못해 이동이 잠겼습니다. 로봇 상태를 확인한 뒤 긴급 정지를 다시 요청하세요.'
            : status === 409 && serverMessage?.includes('browser tab')
            ? '다른 브라우저 탭에서 이 로봇을 조종하고 있습니다.'
            : status === 409 && serverMessage?.includes('Safety STOP')
                ? '안전 정지 확인이 필요해 이동이 잠겼습니다. 긴급 정지를 다시 요청하세요.'
            : status === 409 && serverMessage?.includes('recently ready')
                ? '로봇의 모터 준비 확인이 없거나 안전 잠금 상태입니다. 로봇 상태를 확인하세요.'
            : status === 409 && serverMessage?.includes('offline')
                ? '로봇이 오프라인이어서 이동 명령을 보낼 수 없습니다.'
                : status === 401 || status === 403
                    ? '로봇 제어 권한이 없거나 로그인이 만료되었습니다.'
                    : status === 503
                        ? 'MQTT 연결 장애로 명령을 전달하지 못했습니다.'
                        : '로봇 제어 명령 전송에 실패했습니다.';
        if (mountedRef.current) onStatusRef.current({ type: 'error', message, ...extra });
    }, []);

    const sendMoveCommand = useCallback(async (gait, reportSuccess = true, commandId = commandIdRef.current) => {
        const token = localStorage.getItem('token');
        if (!token || !robotId) return false;
        try {
            const issuedAt = Math.max(Date.now(), issuedAtRef.current + 1);
            issuedAtRef.current = issuedAt;
            if (reportSuccess && mountedRef.current) {
                onStatusRef.current({
                    type: 'pending',
                    commandId,
                    message: gait === 'STOP'
                        ? '로봇 정지 적용을 확인하고 있습니다.'
                        : '로봇이 명령을 적용했는지 확인하고 있습니다.'
                });
            }
            await axios.post(
                `${API_URL}/robots/${encodeURIComponent(robotId)}/command/move`,
                { gait, issuedAt, controlSession: controlSessionRef.current, commandId },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            return true;
        } catch (error) {
            // A delayed failure from an older heartbeat must not overwrite or
            // cancel a newer command in the same direction.
            if (mountedRef.current && commandIdRef.current === commandId && !stopStateRef.current) reportError(error);
            return false;
        }
    }, [reportError, robotId]);

    const stopCommand = useCallback((force = false) => {
        if (stopStateRef.current) return;
        if (heartbeatRef.current !== null) {
            clearInterval(heartbeatRef.current);
            heartbeatRef.current = null;
        }
        if (activeCommandRef.current === null && !force) return;
        activeCommandRef.current = null;
        const commandId = createControlSessionId();
        commandIdRef.current = commandId;
        void sendMoveCommand('STOP', true, commandId);
    }, [sendMoveCommand]);

    const startCommand = useCallback((gait) => {
        if (disabled || stopStateRef.current) return;
        if (heartbeatRef.current !== null) clearInterval(heartbeatRef.current);
        activeCommandRef.current = gait;
        const sendHeartbeat = (reportSuccess = false) => {
            const commandId = createControlSessionId();
            commandIdRef.current = commandId;
            void sendMoveCommand(gait, reportSuccess, commandId).then((sent) => {
                if (!sent && activeCommandRef.current === gait
                    && commandIdRef.current === commandId) {
                    // Current heartbeat failure requires an explicit STOP;
                    // do not wait for the Pi watchdog.
                    stopCommand();
                }
            });
        };
        sendHeartbeat(true);
        heartbeatRef.current = setInterval(() => {
            if (activeCommandRef.current === gait) sendHeartbeat();
        }, 500);
    }, [disabled, sendMoveCommand, stopCommand]);

    const emergencyStop = useCallback(async () => {
        if (stopStateRef.current === 'pending') return;
        stopStateRef.current = 'pending';
        setStopState('pending');
        pressedKeysRef.current.clear();
        pointersRef.current.clear();
        if (heartbeatRef.current !== null) clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
        activeCommandRef.current = null;
        commandIdRef.current = null;
        // The server allocates the STOP ID. This local HTTP phase must not start
        // the ordinary command-result watchdog or accept unrelated STOMP results.
        onStatusRef.current({ type: 'stopping', emergencyStop: true,
            message: '착지·정렬 중… 로봇의 긴급 정지 적용을 확인하고 있습니다.' });
        try {
            const response = await axios.post(`${API_URL}/robots/${encodeURIComponent(robotId)}/command/stop`, {}, {
                headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
                timeout: 25_000,
            });
            if (!mountedRef.current) return;
            stopStateRef.current = null;
            setStopState(null);
            onStatusRef.current({ type: 'success', commandId: response.data?.commandId,
                message: '긴급 정지가 로봇에 적용되었습니다.' });
        } catch (error) {
            if (!mountedRef.current) return;
            stopStateRef.current = 'failed';
            setStopState('failed');
            reportError(error, { emergencyStop: true });
        }
    }, [reportError, robotId]);

    useEffect(() => {
        const pressedKeys = pressedKeysRef.current;
        const pointerCommands = pointersRef.current;
        const handleKeyDown = (event) => {
            if (disabled || stopStateRef.current || event.repeat || !isMovementShortcut(event)) return;
            event.preventDefault();
            const key = event.key.toLowerCase();
            if (pressedKeys.has(key)) return;
            pressedKeys.add(key);
            const command = commandForKeys(pressedKeys);
            if (command === null) stopCommand();
            else startCommand(command);
        };
        const handleKeyUp = (event) => {
            const key = String(event.key || '').toLowerCase();
            // Modifier keys can change while movement is held. Always release a
            // tracked key, and ignore unrelated releases (including typing).
            if (!pressedKeys.delete(key)) return;
            const remainingCommand = commandForKeys(pressedKeys);
            if (remainingCommand === null) stopCommand();
            else startCommand(remainingCommand);
        };
        const handleBlur = () => {
            pressedKeys.clear();
            pointerCommands.clear();
            stopCommand();
        };
        const handleSafetyStop = () => {
            pressedKeys.clear();
            pointerCommands.clear();
            stopCommand(true);
        };
        const handleVisibilityChange = () => {
            if (document.hidden) handleBlur();
        };
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('blur', handleBlur);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('ares:stop-robot-control', handleSafetyStop);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
            window.removeEventListener('blur', handleBlur);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('ares:stop-robot-control', handleSafetyStop);
            pressedKeys.clear();
            pointerCommands.clear();
            stopCommand();
        };
    }, [disabled, startCommand, stopCommand]);

    useEffect(() => {
        if (disabled) stopCommand();
    }, [disabled, stopCommand]);

    const startPointerCommand = (event, gait) => {
        if (disabled || stopStateRef.current) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        pointersRef.current.set(event.pointerId, gait);
        startCommand(gait);
    };
    const stopPointerCommand = (event) => {
        pointersRef.current.delete(event.pointerId);
        const remaining = Array.from(pointersRef.current.values());
        if (remaining.length === 0) stopCommand();
        else startCommand(remaining[remaining.length - 1]);
    };

    return (
        <div className="robot_control_pad" aria-label="로봇 수동 조종기">
            <button type="button" className="key" disabled={movementDisabled}
                aria-label="전진" onPointerDown={(e) => startPointerCommand(e, 'WALK')}
                onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>W</button>
            <div className="key_row">
                <button type="button" className="key" disabled={movementDisabled}
                    aria-label="좌측 평행이동" onPointerDown={(e) => startPointerCommand(e, 'MOVE_VECTOR:0.000,-1.000')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>Q</button>
                <button type="button" className="key" disabled={movementDisabled}
                    aria-label="좌회전" onPointerDown={(e) => startPointerCommand(e, 'TURN_LEFT')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>A</button>
                <button type="button" className="key" disabled={movementDisabled}
                    aria-label="후진" onPointerDown={(e) => startPointerCommand(e, 'BACKWARD')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>S</button>
                <button type="button" className="key" disabled={movementDisabled}
                    aria-label="우회전" onPointerDown={(e) => startPointerCommand(e, 'TURN_RIGHT')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>D</button>
                <button type="button" className="key" disabled={movementDisabled}
                    aria-label="우측 평행이동" onPointerDown={(e) => startPointerCommand(e, 'MOVE_VECTOR:0.000,1.000')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>E</button>
            </div>
            <button type="button" className="emergency_stop_btn" disabled={stopState === 'pending'} onClick={emergencyStop}>
                {stopState === 'pending' ? '착지·정렬 중…' : stopState === 'failed' ? '긴급 정지 재시도' : '긴급 정지'}
            </button>
            <p className="control_disabled_text">긴급 정지는 발을 착지하고 중립으로 정렬합니다. 모터 전원 차단이 아니며 완료까지 시간이 걸릴 수 있습니다.</p>
            {stopState === 'failed' && <p role="alert">정지 확인 실패로 이동이 잠겼습니다. 긴급 정지를 다시 요청하세요.</p>}
            {disabled && <p className="control_disabled_text">센서 연결과 모터 준비가 확인되면 조종할 수 있습니다.</p>}
        </div>
    );
};

// A robot change owns a new request lifecycle; late completions stay in the
// unmounted controller and cannot unlock or report status for the new robot.
const RobotController = (props) => <ScopedRobotController key={props.robotId} {...props} />;
export default RobotController;
