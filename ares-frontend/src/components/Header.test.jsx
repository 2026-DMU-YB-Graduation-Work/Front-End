import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from '../router-components';
import { describe, expect, it, vi } from 'vitest';
import Header from './Header';

describe('로그아웃 안전 정지 순서', () => {
  it('로봇 정지 절차가 끝나기 전에는 인증 토큰을 삭제하지 않는다', async () => {
    localStorage.setItem('token', 'active-token');
    localStorage.setItem('userRole', 'OPERATOR');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    let finishStop;
    const beforeLogout = vi.fn(() => new Promise((resolve) => { finishStop = resolve; }));

    render(
      <MemoryRouter>
        <Header user="operator1" setUser={vi.fn()} isLogin setIsLogin={vi.fn()}
          beforeLogout={beforeLogout} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getAllByRole('button', { name: '로그아웃' }).at(-1));
    expect(beforeLogout).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('token')).toBe('active-token');

    finishStop(true);
    await waitFor(() => expect(localStorage.getItem('token')).toBeNull());
  });
});
