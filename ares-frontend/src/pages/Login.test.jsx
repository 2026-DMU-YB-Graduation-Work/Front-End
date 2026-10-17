import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Login from './Login';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('../router-hooks', () => ({ useNavigate: () => navigate }));
vi.mock('../components/WebBackground', () => ({ default: () => null }));

afterEach(() => {
  vi.unstubAllGlobals();
  navigate.mockClear();
});

function submitLogin() {
  fireEvent.change(screen.getByLabelText('아이디'), { target: { value: 'operator' } });
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'valid-password' } });
  fireEvent.click(screen.getByRole('button', { name: '로그인' }));
}

describe('로그인', () => {
  it('성공 응답의 인증 정보를 저장하고 앱 상태와 경로를 갱신한다', async () => {
    const data = { token: 'access-token', userId: 7, username: 'operator', role: 'OPERATOR' };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => data });
    vi.stubGlobal('fetch', fetchMock);
    const setUser = vi.fn();
    const setIsLogin = vi.fn();
    render(<Login setUser={setUser} setIsLogin={setIsLogin} />);
    submitLogin();

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/'));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ username: 'operator', password: 'valid-password' });
    expect(localStorage.getItem('token')).toBe('access-token');
    expect(localStorage.getItem('userId')).toBe('7');
    expect(localStorage.getItem('username')).toBe('operator');
    expect(localStorage.getItem('userRole')).toBe('OPERATOR');
    expect(setUser).toHaveBeenCalledWith('operator');
    expect(setIsLogin).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('필수 인증 정보가 없는 응답은 로그인 처리하지 않는다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ token: 'partial' }) }));
    const setIsLogin = vi.fn();
    render(<Login setUser={vi.fn()} setIsLogin={setIsLogin} />);
    submitLogin();

    expect((await screen.findByRole('alert')).textContent).toContain('응답 형식');
    expect(setIsLogin).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBeNull();
  });
});
