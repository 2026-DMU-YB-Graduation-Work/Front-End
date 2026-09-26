import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { MissionProvider } from './MissionContext';
import SyncStatusBanner from '../components/SyncStatusBanner';

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

describe('관리 화면 서버 상태 동기화', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.setItem('token', 'test-token');
    axios.get.mockResolvedValue({ data: [] });
  });

  afterEach(() => vi.useRealTimers());

  it('로그인 상태에서 미션과 로봇 목록을 5초마다 다시 조회한다', () => {
    render(<MissionProvider authKey="test-token"><div>child</div></MissionProvider>);
    expect(axios.get).toHaveBeenCalledTimes(2);

    act(() => vi.advanceTimersByTime(5000));
    expect(axios.get).toHaveBeenCalledTimes(4);
  });

  it('동기화 실패를 사용자에게 전역 경고로 표시한다', async () => {
    vi.useRealTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    axios.get.mockRejectedValue(new Error('network offline'));
    render(
      <MissionProvider authKey="test-token">
        <SyncStatusBanner />
      </MissionProvider>
    );

    await waitFor(() => expect(screen.getByRole('alert').textContent)
      .toContain('최신 상태가 아닐 수 있습니다'));
  });
});
