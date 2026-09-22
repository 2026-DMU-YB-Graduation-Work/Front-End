export function formatSensorNumber(value, { digits = 1, fallback = '-' } = {}) {
  if (value == null || (typeof value === 'string' && value.trim() === '')) {
    return fallback;
  }
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue.toFixed(digits) : fallback;
}

export function parseSensorTimestamp(value, fallback = null) {
  if (value == null) return fallback;
  const parsed = value == null ? fallback : new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export const POSTURE_FRESHNESS_MS = 5000;

export function isSensorTimestampFresh(measuredAt, nowMs = Date.now()) {
  const timestamp = parseSensorTimestamp(measuredAt);
  if (!timestamp) return false;
  const ageMs = nowMs - timestamp.getTime();
  return ageMs >= -5000 && ageMs < 5000;
}

const POSTURE_LABELS = {
  ACTIVE: '활성',
  CALIBRATING: '보정 중',
  STALE: '지연',
  FAULT: '고장',
  INVALID: '오류',
  DISABLED: '꺼짐',
  DEGRADED: '저하',
};

const COMPENSATION_LABELS = {
  ACTIVE: '활성',
  STALE: '지연',
  INVALID: '오류',
  DISABLED: '꺼짐',
  DEGRADED: '저하',
};

export function getPostureDiagnostic(posture, sensorMeasuredAt, nowMs = Date.now()) {
  if (!posture || typeof posture !== 'object') {
    return {
      state: null,
      stateLabel: '정보 없음',
      imuLabel: '정보 없음',
      compensationState: null,
      compensationLabel: '정보 없음',
      compensationActive: false,
      fresh: false,
    };
  }

  const state = typeof posture.state === 'string' ? posture.state.toUpperCase() : null;
  const compensationState = typeof posture.compensationState === 'string'
    ? posture.compensationState.toUpperCase() : null;
  const explicitMeasuredAt = parseSensorTimestamp(posture.measuredAt);
  const sensorTimestamp = parseSensorTimestamp(sensorMeasuredAt);
  const sampleAgeMs = Number(posture.sampleAgeMs);
  const derivedMeasuredAt = sensorTimestamp && Number.isFinite(sampleAgeMs) && sampleAgeMs >= 0
    ? new Date(sensorTimestamp.getTime() - sampleAgeMs)
    : sensorTimestamp;
  const measuredAt = explicitMeasuredAt || derivedMeasuredAt;
  const ageMs = measuredAt ? nowMs - measuredAt.getTime() : Number.POSITIVE_INFINITY;
  const fresh = ageMs >= -5000 && ageMs < POSTURE_FRESHNESS_MS && state !== 'STALE';

  let imuLabel = '정보 없음';
  if (state === 'DISABLED') imuLabel = '꺼짐';
  else if (!fresh) imuLabel = '지연';
  else if (state === 'FAULT' || state === 'INVALID') imuLabel = '고장';
  else if (state === 'CALIBRATING') imuLabel = '보정 중';
  else if (state) imuLabel = '정상';

  let compensationLabel = '정보 없음';
  if (posture.compensationEnabled === false) compensationLabel = '꺼짐';
  else if (posture.compensationEnabled === true && !fresh) compensationLabel = '지연';
  else if (posture.compensationEnabled === true) {
    compensationLabel = COMPENSATION_LABELS[compensationState] || '정보 없음';
  }

  return {
    state,
    stateLabel: state === 'DISABLED'
      ? '꺼짐'
      : fresh ? (POSTURE_LABELS[state] || '정보 없음') : '지연',
    imuLabel,
    compensationState,
    compensationLabel,
    compensationActive: posture.compensationEnabled === true
      && compensationState === 'ACTIVE' && fresh,
    measuredAt,
    ageMs,
    fresh,
  };
}
