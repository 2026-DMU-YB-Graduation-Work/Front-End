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
