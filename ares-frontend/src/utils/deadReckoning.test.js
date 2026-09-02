import { describe, expect, it } from 'vitest';
import {
  appendDeadReckoningSample,
  chooseDeadReckoningGridStep,
  createDeadReckoningState,
  normalizeDeadReckoningSample,
  splitDeadReckoningSegments,
} from './deadReckoning';

function sample(measuredAt, posX, posY, heading = 0) {
  return { measuredAt, posX, posY, heading };
}

describe('시연용 데드레코닝 경로', () => {
  it('완전하고 finite이며 신선한 위치만 받고 첫 점을 표시 원점으로 삼는다', () => {
    const now = 100_000;
    expect(normalizeDeadReckoningSample(sample(now, Number.NaN, 2), now)).toBeNull();
    expect(normalizeDeadReckoningSample(sample(now, 1, 2, 361), now)).toBeNull();
    expect(normalizeDeadReckoningSample(sample(now - 5000, 1, 2), now)).toBeNull();

    const state = appendDeadReckoningSample(
      createDeadReckoningState(), sample(now, 12, -3, 90), now
    );
    expect(state.origin).toEqual({ rawX: 12, rawY: -3 });
    expect(state.points[0]).toMatchObject({ x: 0, y: 0, heading: 90 });
  });

  it('strictly-newer만 반영하고 제자리 회전도 새 점 없이 최신 방향과 시각으로 갱신한다', () => {
    const now = 100_000;
    let state = appendDeadReckoningSample(createDeadReckoningState(), sample(now, 0, 0), now);
    state = appendDeadReckoningSample(state, sample(now + 1, 0.001, 0, 180), now + 1);
    expect(state.points).toHaveLength(1);
    expect(state.lastMeasuredAt).toBe(now + 1);
    expect(state.points[0].heading).toBe(180);

    const unchanged = appendDeadReckoningSample(state, sample(now, 1, 0), now + 2);
    expect(unchanged).toBe(state);
  });

  it('최대 점 수를 제한한다', () => {
    const now = 100_000;
    let state = createDeadReckoningState();
    for (let index = 0; index < 305; index += 1) {
      state = appendDeadReckoningSample(
        state, sample(now + index, index * 0.01, 0), now + index, 300
      );
    }
    expect(state.points).toHaveLength(300);
    expect(state.points.at(-1).x).toBeCloseTo(3.04);
  });

  it('극단 좌표에서도 격자 수가 고정 상한을 넘지 않도록 축척을 확대한다', () => {
    const extent = 11_500;
    const step = chooseDeadReckoningGridStep(extent);
    expect(Math.floor(extent / step)).toBeLessThanOrEqual(8);
  });

  it('장기 gap, 비현실적 점프, 좌표 reset 의심 구간을 별도 선분으로 나눈다', () => {
    const now = 100_000;
    let state = appendDeadReckoningSample(createDeadReckoningState(), sample(now, 0, 0), now);
    state = appendDeadReckoningSample(state, sample(now + 100, 2, 0), now + 100);
    state = appendDeadReckoningSample(state, sample(now + 6000, 2.1, 0), now + 6000);
    state = appendDeadReckoningSample(state, sample(now + 6100, 0, 0), now + 6100);
    expect(splitDeadReckoningSegments(state.points)).toHaveLength(4);
  });

  it('점프 경계점 직후 제자리 회전으로 점을 교체해도 선분 경계를 보존한다', () => {
    const now = 100_000;
    let state = appendDeadReckoningSample(createDeadReckoningState(), sample(now, 0, 0), now);
    state = appendDeadReckoningSample(state, sample(now + 100, 2, 0), now + 100);
    expect(splitDeadReckoningSegments(state.points)).toHaveLength(2);

    state = appendDeadReckoningSample(state, sample(now + 101, 2.001, 0, 90), now + 101);
    expect(state.points).toHaveLength(2);
    expect(state.points.at(-1)).toMatchObject({ heading: 90, breakBefore: true });
    expect(splitDeadReckoningSegments(state.points)).toHaveLength(2);
  });
});
