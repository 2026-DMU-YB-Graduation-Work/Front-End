import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BrowserRouter,
  Link,
  MemoryRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
} from './router-components';

function Pages() {
  return (
    <>
      <Link to="/next">다음</Link>
      <Routes>
        <Route path="/start" element={<div>시작 화면</div>} />
        <Route path="/next" element={<div>다음 화면</div>} />
      </Routes>
    </>
  );
}

describe('로컬 라우터 어댑터', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('MemoryRouter가 initialIndex와 링크 이동을 지원한다', async () => {
    render(
      <MemoryRouter initialEntries={['/start', '/next']} initialIndex={0}>
        <Pages />
      </MemoryRouter>
    );

    expect(screen.getByText('시작 화면')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: '다음' }));
    await waitFor(() => expect(screen.getByText('다음 화면')).toBeTruthy());
  });

  it('BrowserRouter가 링크 이동과 popstate 갱신을 반영한다', async () => {
    window.history.replaceState({}, '', '/start');
    render(<BrowserRouter><Pages /></BrowserRouter>);

    fireEvent.click(screen.getByRole('link', { name: '다음' }));
    await waitFor(() => expect(window.location.pathname).toBe('/next'));
    expect(screen.getByText('다음 화면')).toBeTruthy();

    window.history.replaceState({}, '', '/start');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => expect(screen.getByText('시작 화면')).toBeTruthy());
  });

  it('Navigate replace가 현재 history 항목을 교체하고 보호 경로를 차단한다', async () => {
    window.history.replaceState({}, '', '/private');
    const replaceState = vi.spyOn(window.history, 'replaceState');

    render(
      <BrowserRouter>
        <Routes>
          <Route path="/private" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<div>로그인 필요</div>} />
        </Routes>
      </BrowserRouter>
    );

    await waitFor(() => expect(screen.getByText('로그인 필요')).toBeTruthy());
    expect(window.location.pathname).toBe('/login');
    expect(replaceState).toHaveBeenCalled();
  });

  it('인증된 사용자는 같은 보호 경로의 내용을 본다', () => {
    render(
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route path="/private" element={<div>보호된 화면</div>} />
          <Route path="/login" element={<div>로그인 필요</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('보호된 화면')).toBeTruthy();
  });

  it('modifier-click은 SPA 경로를 변경하지 않는다', () => {
    window.history.replaceState({}, '', '/start');
    render(<BrowserRouter><Pages /></BrowserRouter>);

    fireEvent.click(screen.getByRole('link', { name: '다음' }), { ctrlKey: true });
    expect(window.location.pathname).toBe('/start');
    expect(screen.getByText('시작 화면')).toBeTruthy();
  });

  it('NavLink가 중첩 경로와 end 일치 상태를 구분한다', () => {
    render(
      <MemoryRouter initialEntries={['/status/detail']}>
        <NavLink to="/status" className={({ isActive }) => isActive ? 'active' : 'idle'}>
          상태
        </NavLink>
        <NavLink to="/status" end className={({ isActive }) => isActive ? 'active' : 'idle'}>
          정확한 상태
        </NavLink>
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: '상태' }).className).toBe('active');
    expect(screen.getByRole('link', { name: '상태' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: '정확한 상태' }).className).toBe('idle');
    expect(screen.getByRole('link', { name: '정확한 상태' }).hasAttribute('aria-current')).toBe(false);
  });
});
