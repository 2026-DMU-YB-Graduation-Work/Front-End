import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Signup from './Signup';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('../router-hooks', () => ({ useNavigate: () => navigate }));
vi.mock('../components/WebBackground', () => ({ default: () => null }));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

function submit(password) {
  render(<Signup />);
  for (const [label, value] of Object.entries({
    '아이디': 'new-operator', '비밀번호': password, '비밀번호 확인': password,
    '이름': '운영자', '전화번호': '010-1234-5678',
  })) fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: '회원가입 요청' }));
}

it.each(['a'.repeat(73), '가'.repeat(25), '😀'.repeat(19), 'short']) (
  'rejects passwords outside the server length contract: %s', (password) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    submit(password);
    expect(screen.getByRole('alert').textContent).toContain('UTF-8 72바이트 이하');
    expect(fetchMock).not.toHaveBeenCalled();
  }
);

it.each(['a'.repeat(72), '가'.repeat(24), '😀'.repeat(18)]) (
  'sends the complete password at the 72-byte boundary: %s', async (password) => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('alert', vi.fn());
    submit(password);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/login'));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).password).toBe(password);
  }
);
