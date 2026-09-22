import { useEffect, useRef, useState } from 'react';
import { API_URL } from '../config';
import { createJpegAccumulator } from '../utils/mjpeg';

const FRAME_TIMEOUT_MS = 5000;

export default function AuthenticatedMjpeg({
  robotId,
  active = true,
  retryKey = 0,
  className,
  style,
  alt = '실시간 로봇 영상',
  onConnected,
  onError,
}) {
  const [frame, setFrame] = useState({ robotId, retryKey, active, url: '' });
  const currentUrlRef = useRef('');
  const callbacksRef = useRef({ onConnected, onError });
  const streamGenerationRef = useRef(0);

  useEffect(() => {
    callbacksRef.current = { onConnected, onError };
  }, [onConnected, onError]);

  useEffect(() => {
    const generation = ++streamGenerationRef.current;
    const previousUrl = currentUrlRef.current;
    currentUrlRef.current = '';
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    if (!active || !robotId) return undefined;

    const controller = new AbortController();
    let connected = false;
    let frameTimer;
    const failStream = (error) => {
      if (controller.signal.aborted || streamGenerationRef.current !== generation) return;
      window.clearTimeout(frameTimer);
      controller.abort();
      const staleUrl = currentUrlRef.current;
      currentUrlRef.current = '';
      if (staleUrl) URL.revokeObjectURL(staleUrl);
      setFrame({ robotId, retryKey, active, url: '' });
      callbacksRef.current.onError?.(error);
    };
    const armFrameTimer = () => {
      window.clearTimeout(frameTimer);
      frameTimer = window.setTimeout(() => failStream(new Error(connected
        ? '영상 지연: 5초 동안 새 영상 프레임을 수신하지 못했습니다.'
        : '첫 영상 프레임을 시간 내 수신하지 못했습니다.')), FRAME_TIMEOUT_MS);
    };
    armFrameTimer();

    const replaceFrame = (jpeg) => {
      if (controller.signal.aborted || streamGenerationRef.current !== generation) return;
      const nextUrl = URL.createObjectURL(new Blob([jpeg], { type: 'image/jpeg' }));
      const previousUrl = currentUrlRef.current;
      currentUrlRef.current = nextUrl;
      setFrame({ robotId, retryKey, active, url: nextUrl });
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      armFrameTimer();
      if (!connected) {
        connected = true;
        callbacksRef.current.onConnected?.();
      }
    };
    const accumulator = createJpegAccumulator(replaceFrame);

    const readStream = async () => {
      const token = localStorage.getItem('token');
      if (!token) throw new Error('로그인 토큰이 없습니다.');

      const response = await fetch(`${API_URL}/video/${encodeURIComponent(robotId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error(`영상 연결 실패: HTTP ${response.status}`);

      const reader = response.body.getReader();
      while (!controller.signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        if (controller.signal.aborted || streamGenerationRef.current !== generation) break;
        accumulator.feed(value);
      }
      if (!controller.signal.aborted) throw new Error('영상 스트림이 종료되었습니다.');
    };

    readStream().catch(failStream).finally(() => window.clearTimeout(frameTimer));

    return () => {
      window.clearTimeout(frameTimer);
      controller.abort();
      if (streamGenerationRef.current === generation) streamGenerationRef.current += 1;
    };
  }, [active, retryKey, robotId]);

  useEffect(() => () => {
    if (currentUrlRef.current) URL.revokeObjectURL(currentUrlRef.current);
  }, []);

  // Reset before rendering when a stream is stopped/restarted or its identity
  // changes. A revoked URL from an earlier activation must never reappear.
  if (frame.robotId !== robotId || frame.retryKey !== retryKey || frame.active !== active) {
    setFrame({ robotId, retryKey, active, url: '' });
    return null;
  }
  if (!active || !frame.url) return null;
  return <img src={frame.url} className={className} style={style} alt={alt} />;
}
