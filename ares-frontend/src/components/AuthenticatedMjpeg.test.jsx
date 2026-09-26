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
  it('새 JPEG를 받을 때마다 대기를 갱신하고 5초 멈추면 오래된 영상을 제거한다', async () => {
    const onError = vi.fn();
    const onConnected = vi.fn();
    let resolveNext;
    const read = vi.fn(() => new Promise(resolve => { resolveNext = resolve; }));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true, status: 200, body: { getReader: () => ({ read }) },
    }));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:frame');
    render(<AuthenticatedMjpeg robotId="robot-01" onError={onError} onConnected={onConnected} />);
    await act(async () => Promise.resolve());
    const deliverFrame = async () => act(async () => {
      resolveNext({ value: new Uint8Array([0xff, 0xd8, 1, 0xff, 0xd9]), done: false });
      await Promise.resolve();
    });
    await deliverFrame();
    await act(async () => vi.advanceTimersByTimeAsync(4000));
    await deliverFrame();
    await act(async () => vi.advanceTimersByTimeAsync(4000));
    expect(onError).not.toHaveBeenCalled();
    expect(screen.getByRole('img')).toBeTruthy();
    // Network bytes that never complete a JPEG must not mask a stalled camera.
    await act(async () => {
      resolveNext({ value: new Uint8Array([0xff, 0xd8, 1]), done: false });
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(onConnected).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toContain('영상 지연');
    expect(screen.queryByRole('img')).toBeNull();
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it('해제한 이전 스트림의 늦은 실패를 현재 화면에 전달하지 않는다', async () => {
    let rejectOld;
    const onError = vi.fn();
    vi.stubGlobal('fetch', vi.fn()
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectOld = reject; }))
      .mockImplementation(() => new Promise(() => {})));
    const view = render(<AuthenticatedMjpeg robotId="robot-01" onError={onError} />);
    view.rerender(<AuthenticatedMjpeg robotId="robot-02" onError={onError} />);
    await act(async () => rejectOld(new Error('old stream failed')));
    expect(onError).not.toHaveBeenCalled();
  });

  it('같은 로봇 영상을 중단 후 다시 시작해도 폐기한 프레임을 재노출하지 않는다', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:old-frame');
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const read = vi.fn()
      .mockResolvedValueOnce({ value: new Uint8Array([0xff, 0xd8, 1, 0xff, 0xd9]), done: false })
      .mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true, status: 200, body: { getReader: () => ({ read }) },
    }));
    const view = render(<AuthenticatedMjpeg robotId="robot-01" />);
    await act(async () => Promise.resolve());
    expect(screen.getByRole('img').getAttribute('src')).toBe('blob:old-frame');
    view.rerender(<AuthenticatedMjpeg robotId="robot-01" active={false} />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(revoke).toHaveBeenCalledWith('blob:old-frame');
    view.rerender(<AuthenticatedMjpeg robotId="robot-01" active />);
    await act(async () => Promise.resolve());
    expect(screen.queryByRole('img')).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('새 프레임 없이 로봇을 왕복 변경해도 원래 로봇의 폐기한 영상을 표시하지 않는다', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:old-frame');
    const read = vi.fn()
      .mockResolvedValueOnce({ value: new Uint8Array([0xff, 0xd8, 1, 0xff, 0xd9]), done: false })
      .mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true, status: 200, body: { getReader: () => ({ read }) },
    }));
    const view = render(<AuthenticatedMjpeg robotId="robot-01" />);
    await act(async () => Promise.resolve());
    expect(screen.getByRole('img')).toBeTruthy();
    view.rerender(<AuthenticatedMjpeg robotId="robot-02" />);
    view.rerender(<AuthenticatedMjpeg robotId="robot-01" />);
    await act(async () => Promise.resolve());
    expect(screen.queryByRole('img')).toBeNull();
  });

});
