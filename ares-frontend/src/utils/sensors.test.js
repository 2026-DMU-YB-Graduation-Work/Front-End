import { describe, expect, it } from 'vitest';
import { formatSensorNumber, parseSensorTimestamp } from './sensors';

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
});
