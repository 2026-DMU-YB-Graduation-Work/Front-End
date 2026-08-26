import React from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

vi.mock('./components/Header', () => ({ default: () => <div>header</div> }));
vi.mock('./components/Footer', () => ({ default: () => <div>footer</div> }));
vi.mock('./components/SyncStatusBanner', () => ({ default: () => null }));
vi.mock('./context/MissionContext', () => ({
  MissionProvider: ({ children }) => children,
}));

vi.mock('./pages/Main', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/Status', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/Monitoring', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/Login', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/Signup', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/AuthSelect', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/AdminList', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/MissionAdd', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/RobotAdd', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/MissionRobotSelect', () => ({ default: () => <div>page</div> }));
vi.mock('./pages/AdminControl', () => ({ default: () => <div>page</div> }));

function expiringToken(expiresAtMs) {
  const payload = btoa(JSON.stringify({ exp: Math.ceil(expiresAtMs / 1000) }))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `header.${payload}.signature`;
}

describe('JWT 만료 시 로봇 안전 정지', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-01T00:00:00.000Z'));
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('토큰을 지우기 전에 배정 로봇 STOP API를 기존 토큰으로 호출한다', async () => {
    const token = expiringToken(Date.now() + 1000);
    const selection = { missionId: 1, zoneId: 2, robotId: 'robot-01' };
    localStorage.setItem('token', token);
    localStorage.setItem('userRole', 'OPERATOR');
    localStorage.setItem('username', 'operator1');
    sessionStorage.setItem('current_selection', JSON.stringify(selection));

    const stopCalls = [];
    vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
      if (String(url).includes('/command/stop')) {
        stopCalls.push({
          url: String(url),
          authorization: options.headers?.Authorization,
          tokenAtCall: localStorage.getItem('token'),
        });
        return { ok: true, status: 200 };
      }
      return { ok: true, status: 200, json: async () => selection };
    }));

    render(<App />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });

    expect(stopCalls).toHaveLength(1);
    expect(stopCalls[0]).toEqual(expect.objectContaining({
      authorization: `Bearer ${token}`,
      tokenAtCall: token,
    }));
    expect(stopCalls[0].url).toContain('/robots/robot-01/command/stop');
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('실제 만료 3초 전에 STOP하고 만료 시각까지 토큰을 유지한다', async () => {
    const token = expiringToken(Date.now() + 10_000);
    const selection = { missionId: 1, zoneId: 2, robotId: 'robot-01' };
    localStorage.setItem('token', token);
    localStorage.setItem('userRole', 'OPERATOR');
    localStorage.setItem('username', 'operator1');
    sessionStorage.setItem('current_selection', JSON.stringify(selection));
    const stopTimes = [];
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (String(url).includes('/command/stop')) {
        stopTimes.push(Date.now());
        return { ok: true, status: 200 };
      }
      return { ok: true, status: 200, json: async () => selection };
    }));

    render(<App />);
    await act(async () => vi.advanceTimersByTimeAsync(6_999));
    expect(stopTimes).toHaveLength(0);
    expect(localStorage.getItem('token')).toBe(token);

    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(stopTimes).toEqual([Date.parse('2026-08-01T00:00:07.000Z')]);
    expect(localStorage.getItem('token')).toBe(token);

    await act(async () => vi.advanceTimersByTimeAsync(2_999));
    expect(localStorage.getItem('token')).toBe(token);
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(localStorage.getItem('token')).toBeNull();
  });
});
