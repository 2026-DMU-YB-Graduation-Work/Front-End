import { describe, expect, it } from 'vitest';
import { formatSensorNumber, getPostureDiagnostic, isSensorTimestampFresh, parseSensorTimestamp } from './sensors';

describe('센서 데이터 표시 안전성', () => {
  it('숫자 문자열을 표시하고 누락되거나 잘못된 값은 대체 문구로 처리한다', () => {
    expect(formatSensorNumber('23.45')).toBe('23.4');
    expect(formatSensorNumber(null)).toBe('-');
    expect(formatSensorNumber(undefined)).toBe('-');
    expect(formatSensorNumber('   ')).toBe('-');
    expect(formatSensorNumber('not-a-number')).toBe('-');
  });

  it('잘못된 타임스탬프는 수신 시각으로 대체한다', () => {
    const fallback = new Date('2026-07-13T00:00:00Z');
    expect(parseSensorTimestamp('invalid', fallback)).toBe(fallback);
  });

  it('5초를 넘는 과거값과 과도한 미래값을 fresh로 보지 않는다', () => {
    const now = 1_000_000;
    expect(isSensorTimestampFresh(new Date(now - 100), now)).toBe(true);
    expect(isSensorTimestampFresh(new Date(now - 5_001), now)).toBe(false);
    expect(isSensorTimestampFresh(new Date(now + 5_001), now)).toBe(false);
  });

  it('자세 샘플의 실제 측정 시각을 기준으로 freshness를 계산한다', () => {
    const now = 1_000_000;
    const active = getPostureDiagnostic(
      { state: 'ACTIVE', sampleAgeMs: 20 }, now - 100, now
    );
    expect(active.fresh).toBe(true);
    expect(active.stateLabel).toBe('활성');

    const stale = getPostureDiagnostic(
      { state: 'ACTIVE', sampleAgeMs: 6000 }, now, now
    );
    expect(stale.fresh).toBe(false);
    expect(stale.imuLabel).toBe('지연');
  });

  it('자세 payload가 없으면 과거 활성 상태를 추론하지 않는다', () => {
    expect(getPostureDiagnostic(null, Date.now()).stateLabel).toBe('정보 없음');
  });

  it('IMU ACTIVE와 Pi 보정 활성 상태를 분리한다', () => {
    const now = Date.now();
    const disabled = getPostureDiagnostic({
      state: 'ACTIVE', sampleAgeMs: 0,
      compensationEnabled: false, compensationState: 'DISABLED',
    }, now, now);
    expect(disabled.imuLabel).toBe('정상');
    expect(disabled.compensationLabel).toBe('꺼짐');
    expect(disabled.compensationActive).toBe(false);

    const enabled = getPostureDiagnostic({
      state: 'ACTIVE', sampleAgeMs: 0,
      compensationEnabled: true, compensationState: 'ACTIVE',
    }, now, now);
    expect(enabled.compensationLabel).toBe('활성');
    expect(enabled.compensationActive).toBe(true);
  });

  it('IMU와 Pi 자세 보정이 비활성이면 둘 다 꺼짐으로 표시한다', () => {
    const now = Date.now();
    const diagnostic = getPostureDiagnostic({
      state: 'DISABLED', sampleAgeMs: 0,
      compensationEnabled: false, compensationState: 'DISABLED',
    }, now, now);

    expect(diagnostic.fresh).toBe(true);
    expect(diagnostic.imuLabel).toBe('꺼짐');
    expect(diagnostic.compensationLabel).toBe('꺼짐');
    expect(diagnostic.compensationActive).toBe(false);
  });

  it('오래된 IMU 비활 telemetry도 지연이 아닌 의도적 꺼짐으로 표시한다', () => {
    const now = Date.now();
    const diagnostic = getPostureDiagnostic({
      state: 'DISABLED', sampleAgeMs: 300_000,
      compensationEnabled: false, compensationState: 'DISABLED',
    }, now, now);

    expect(diagnostic.fresh).toBe(false);
    expect(diagnostic.stateLabel).toBe('꺼짐');
    expect(diagnostic.imuLabel).toBe('꺼짐');
    expect(diagnostic.compensationLabel).toBe('꺼짐');
  });

  it('구형 posture payload는 IMU만 표시하고 보정 상태를 추론하지 않는다', () => {
    const now = Date.now();
    const diagnostic = getPostureDiagnostic(
      { state: 'ACTIVE', sampleAgeMs: 0 }, now, now
    );
    expect(diagnostic.imuLabel).toBe('정상');
    expect(diagnostic.compensationLabel).toBe('정보 없음');
  });
});
