import React, { useCallback, useEffect, useRef } from 'react';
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
    if (forward !== 0 || left !== 0) return vectorCommand(-forward, left);
    if (pressedKeys.has('a') !== pressedKeys.has('d')) {
        return pressedKeys.has('a') ? 'TURN_LEFT' : 'TURN_RIGHT';
    }
    return null;
};

const RobotController = ({ robotId, disabled = false, onStatus = () => {} }) => {
    const activeCommandRef = useRef(null);
    const heartbeatRef = useRef(null);
    const pressedKeysRef = useRef(new Set());
    const pointersRef = useRef(new Map());
    const issuedAtRef = useRef(0);
    const controlSessionRef = useRef(createControlSessionId());
    const commandIdRef = useRef(null);
    const onStatusRef = useRef(onStatus);
    onStatusRef.current = onStatus;

    const reportError = useCallback((error) => {
        const status = error.response?.status;
        const serverMessage = error.response?.data?.error;
        const message = status === 409 && serverMessage?.includes('browser tab')
            ? '다른 브라우저 탭에서 이 로봇을 조종하고 있습니다.'
            : status === 409 && serverMessage?.includes('offline')
                ? '로봇이 오프라인이어서 이동 명령을 보낼 수 없습니다.'
                : status === 401 || status === 403
                    ? '로봇 제어 권한이 없거나 로그인이 만료되었습니다.'
                    : status === 503
                        ? 'MQTT 연결 장애로 명령을 전달하지 못했습니다.'
                        : '로봇 제어 명령 전송에 실패했습니다.';
        onStatusRef.current({ type: 'error', message });
    }, []);

    const sendMoveCommand = useCallback(async (gait, reportSuccess = true, commandId = commandIdRef.current) => {
        const token = localStorage.getItem('token');
        if (!token || !robotId) return false;
        try {
            const issuedAt = Math.max(Date.now(), issuedAtRef.current + 1);
            issuedAtRef.current = issuedAt;
            if (reportSuccess) {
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
            if (commandIdRef.current === commandId) reportError(error);
            return false;
        }
    }, [reportError, robotId]);

    const stopCommand = useCallback((force = false) => {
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
        if (disabled) return;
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
        pressedKeysRef.current.clear();
        pointersRef.current.clear();
        if (heartbeatRef.current !== null) clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
        activeCommandRef.current = null;
        const commandId = createControlSessionId();
        commandIdRef.current = commandId;
        try {
            const response = await axios.post(`${API_URL}/robots/${encodeURIComponent(robotId)}/command/stop`, {}, {
                headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
            });
            // This endpoint returns 200 only after the exact STOP receipt reached APPLIED.
            // Reporting it as pending can regress an earlier STOMP APPLIED notification and
            // later produce a false client-side timeout.
            onStatusRef.current({ type: 'success', commandId: response.data?.commandId || commandId,
                message: '긴급 정지가 로봇에 적용되었습니다.' });
        } catch (error) {
            reportError(error);
        }
    }, [reportError, robotId]);

    useEffect(() => {
        const pressedKeys = pressedKeysRef.current;
        const pointerCommands = pointersRef.current;
        const commandByKey = {
            w: 'WALK', s: 'BACKWARD', a: 'TURN_LEFT', d: 'TURN_RIGHT',
            q: 'MOVE_VECTOR:0.000,1.000', e: 'MOVE_VECTOR:0.000,-1.000'
        };
        const handleKeyDown = (event) => {
            if (disabled || !isMovementShortcut(event)) return;
            event.preventDefault();
            const key = event.key.toLowerCase();
            if (pressedKeys.has(key)) return;
            pressedKeys.add(key);
            startCommand(commandForKeys(pressedKeys) || commandByKey[key]);
        };
        const handleKeyUp = (event) => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            const key = String(event.key || '').toLowerCase();
            if (!commandByKey[key]) return;
            pressedKeys.delete(key);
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
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('blur', handleBlur);
        window.addEventListener('ares:stop-robot-control', handleSafetyStop);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
            window.removeEventListener('blur', handleBlur);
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
        if (disabled) return;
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
            <button type="button" className="key" disabled={disabled}
                aria-label="전진" onPointerDown={(e) => startPointerCommand(e, 'WALK')}
                onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>W</button>
            <div className="key_row">
                <button type="button" className="key" disabled={disabled}
                    aria-label="좌측 평행이동" onPointerDown={(e) => startPointerCommand(e, 'MOVE_VECTOR:0.000,1.000')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>Q</button>
                <button type="button" className="key" disabled={disabled}
                    aria-label="좌회전" onPointerDown={(e) => startPointerCommand(e, 'TURN_LEFT')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>A</button>
                <button type="button" className="key" disabled={disabled}
                    aria-label="후진" onPointerDown={(e) => startPointerCommand(e, 'BACKWARD')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>S</button>
                <button type="button" className="key" disabled={disabled}
                    aria-label="우회전" onPointerDown={(e) => startPointerCommand(e, 'TURN_RIGHT')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>D</button>
                <button type="button" className="key" disabled={disabled}
                    aria-label="우측 평행이동" onPointerDown={(e) => startPointerCommand(e, 'MOVE_VECTOR:0.000,-1.000')}
                    onPointerUp={stopPointerCommand} onPointerCancel={stopPointerCommand}>E</button>
            </div>
            <button type="button" className="emergency_stop_btn" onClick={emergencyStop}>
                긴급 정지
            </button>
            {disabled && <p className="control_disabled_text">센서 연결 후 조종할 수 있습니다.</p>}
        </div>
    );
};

export default RobotController;
