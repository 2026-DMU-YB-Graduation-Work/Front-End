import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AuthenticatedMjpeg from './AuthenticatedMjpeg';
import { createJpegAccumulator } from '../utils/mjpeg';

describe('AuthenticatedMjpeg', () => {
  it('분할 marker와 연속 JPEG를 재사용 버퍼에서 순서대로 추출한다', () => {
    const frames = [];
    const accumulator = createJpegAccumulator((frame) => frames.push(Array.from(frame)), 64);

    accumulator.feed(new Uint8Array([0x00, 0xff]));
    accumulator.feed(new Uint8Array([0xd8, 0x01, 0xff, 0xd9, 0xff, 0xd8, 0x02]));
    accumulator.feed(new Uint8Array([0xff, 0xd9]));

    expect(frames).toEqual([
      [0xff, 0xd8, 0x01, 0xff, 0xd9],
      [0xff, 0xd8, 0x02, 0xff, 0xd9],
    ]);
  });

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.setItem('token', 'test-token');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('HTTP 연결 후 첫 JPEG가 오지 않으면 대기를 종료하고 오류를 알린다', async () => {
    const onError = vi.fn();
    const read = vi.fn(() => new Promise(() => {}));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: { getReader: () => ({ read }) },
    }));

    render(<AuthenticatedMjpeg robotId="robot-01" onError={onError} />);
    await act(async () => { await Promise.resolve(); });
    await act(async () => { vi.advanceTimersByTime(5000); await Promise.resolve(); });

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toContain('첫 영상 프레임');
  });

  it('robotId가 바뀌면 이전 로봇 JPEG를 즉시 제거한다', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:robot-01');
    let reads = 0;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: { getReader: () => ({ read: () => {
        reads += 1;
        return reads === 1
          ? Promise.resolve({ value: new Uint8Array([0xff, 0xd8, 1, 0xff, 0xd9]), done: false })
          : new Promise(() => {});
      } }) },
    }));
    const view = render(<AuthenticatedMjpeg robotId="robot-01" />);
    await act(async () => Promise.resolve());
    expect(screen.getByRole('img')).toBeTruthy();

    view.rerender(<AuthenticatedMjpeg robotId="robot-02" />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(revoke).toHaveBeenCalledWith('blob:robot-01');
  });

  it('취소된 이전 로봇의 늦은 프레임이 새 로봇 영상을 덮지 않는다', async () => {
    let resolveOld;
    let resolveNew;
    const never = () => new Promise(() => {});
    const readers = {
      'robot-01': vi.fn()
        .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
        .mockImplementation(never),
      'robot-02': vi.fn()
        .mockImplementationOnce(() => new Promise((resolve) => { resolveNew = resolve; }))
        .mockImplementation(never),
    };
    vi.stubGlobal('fetch', vi.fn((url) => {
      const robotId = url.includes('robot-02') ? 'robot-02' : 'robot-01';
      return Promise.resolve({
        ok: true,
        status: 200,
        body: { getReader: () => ({ read: readers[robotId] }) },
      });
    }));
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:robot-02');
    const revoke = vi.spyOn(URL, 'revokeObjectURL');

    const view = render(<AuthenticatedMjpeg robotId="robot-01" />);
    await act(async () => Promise.resolve());
    view.rerender(<AuthenticatedMjpeg robotId="robot-02" />);
    await act(async () => Promise.resolve());

    await act(async () => {
      resolveNew({ value: new Uint8Array([0xff, 0xd8, 2, 0xff, 0xd9]), done: false });
      await Promise.resolve();
    });
    expect(screen.getByRole('img').getAttribute('src')).toBe('blob:robot-02');

    await act(async () => {
      resolveOld({ value: new Uint8Array([0xff, 0xd8, 1, 0xff, 0xd9]), done: false });
      await Promise.resolve();
    });
    expect(create).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('img').getAttribute('src')).toBe('blob:robot-02');
    expect(revoke).not.toHaveBeenCalledWith('blob:robot-02');
  });
});
