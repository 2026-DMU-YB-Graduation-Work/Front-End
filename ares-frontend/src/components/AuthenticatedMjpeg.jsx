import { useEffect, useRef, useState } from 'react';
import { API_URL } from '../config';

const MAX_BUFFER_BYTES = 4 * 1024 * 1024;

function findMarker(bytes, first, second, start = 0) {
  for (let index = start; index < bytes.length - 1; index += 1) {
    if (bytes[index] === first && bytes[index + 1] === second) return index;
  }
  return -1;
}

function appendBytes(left, right) {
  const merged = new Uint8Array(left.length + right.length);
  merged.set(left);
  merged.set(right, left.length);
  return merged;
}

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
  const [frameUrl, setFrameUrl] = useState('');
  const currentUrlRef = useRef('');
  const callbacksRef = useRef({ onConnected, onError });

  useEffect(() => {
    callbacksRef.current = { onConnected, onError };
  }, [onConnected, onError]);

  useEffect(() => {
    if (!active || !robotId) return undefined;

    const controller = new AbortController();
    let connected = false;

    const replaceFrame = (jpeg) => {
      const nextUrl = URL.createObjectURL(new Blob([jpeg], { type: 'image/jpeg' }));
      const previousUrl = currentUrlRef.current;
      currentUrlRef.current = nextUrl;
      setFrameUrl(nextUrl);
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      if (!connected) {
        connected = true;
        callbacksRef.current.onConnected?.();
      }
    };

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
      let buffer = new Uint8Array();
      while (!controller.signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer = appendBytes(buffer, value);

        let start = findMarker(buffer, 0xff, 0xd8);
        while (start >= 0) {
          const end = findMarker(buffer, 0xff, 0xd9, start + 2);
          if (end < 0) break;
          replaceFrame(buffer.slice(start, end + 2));
          buffer = buffer.slice(end + 2);
          start = findMarker(buffer, 0xff, 0xd8);
        }

        if (buffer.length > MAX_BUFFER_BYTES) {
          buffer = start >= 0 ? buffer.slice(start) : new Uint8Array();
        }
      }
      if (!controller.signal.aborted) throw new Error('영상 스트림이 종료되었습니다.');
    };

    readStream().catch((error) => {
      if (error.name !== 'AbortError') callbacksRef.current.onError?.(error);
    });

    return () => controller.abort();
  }, [active, retryKey, robotId]);

  useEffect(() => () => {
    if (currentUrlRef.current) URL.revokeObjectURL(currentUrlRef.current);
  }, []);

  if (!frameUrl) return null;
  return <img src={frameUrl} className={className} style={style} alt={alt} />;
}
