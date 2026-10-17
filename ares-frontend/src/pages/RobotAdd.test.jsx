import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RobotAdd from './RobotAdd';

describe('로봇 분석 영상 주소 관리', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'admin-token');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('기존 robotKey의 Raspberry Pi 영상 주소를 PATCH하고 응답으로 목록을 갱신한다', async () => {
    const original = {
      id: 1,
      robot_key: 'robot-01',
      video_url: 'http://192.168.0.21:5000/video_feed',
      status: '온라인',
      last_seen_at: '2026-08-27 14:00',
    };
    const updated = {
      ...original,
      video_url: 'http://192.168.0.31:5000/video_feed',
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => [original] })
      .mockResolvedValueOnce({ ok: true, json: async () => updated });
    vi.stubGlobal('fetch', fetchMock);

    render(<RobotAdd />);

    await screen.findByText('robot-01');
    fireEvent.click(screen.getByRole('button', { name: '영상 주소 수정' }));
    fireEvent.change(screen.getByLabelText('Raspberry Pi 분석 영상 주소', { selector: 'input' }), {
      target: { value: updated.video_url },
    });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/robots\/robot-01\/video$/),
      expect.objectContaining({
        method: 'PATCH',
        headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }),
        body: JSON.stringify({ videoUrl: updated.video_url }),
      })
    ));
    await waitFor(() => expect(screen.getByTitle(updated.video_url)).toBeTruthy());
    expect(screen.queryByRole('button', { name: '저장' })).toBeNull();
  });

  it('백엔드 오류 메시지를 관리자에게 표시한다', async () => {
    const robot = {
      id: 1,
      robot_key: 'robot-01',
      video_url: 'http://192.168.0.21:5000/video_feed',
      status: '온라인',
      last_seen_at: '-',
    };
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => [robot] })
      .mockResolvedValueOnce({
        ok: false,
        text: async () => '허용 목록에 등록된 로봇 영상 호스트만 사용할 수 있습니다.',
      }));

    render(<RobotAdd />);
    await screen.findByText('robot-01');
    fireEvent.click(screen.getByRole('button', { name: '영상 주소 수정' }));
    fireEvent.change(screen.getByLabelText('Raspberry Pi 분석 영상 주소', { selector: 'input' }), {
      target: { value: 'http://192.168.0.99:5000/video_feed' },
    });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      '허용 목록에 등록된 로봇 영상 호스트만 사용할 수 있습니다.'
    );
  });
});
