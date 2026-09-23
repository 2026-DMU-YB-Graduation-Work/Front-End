export const DEAD_RECKONING_MAX_POINTS = 300;
export const DEAD_RECKONING_FRESHNESS_MS = 5000;

const POSITION_DECIMATION_M = 0.005;
const LONG_GAP_MS = DEAD_RECKONING_FRESHNESS_MS;
const JUMP_BASE_M = 0.25;
const MAX_PLAUSIBLE_SPEED_MPS = 0.5;
const RESET_PREVIOUS_RADIUS_M = 0.5;
const RESET_CURRENT_RADIUS_M = 0.05;

export function createDeadReckoningState() {
  return { origin: null, points: [], lastMeasuredAt: null };
}

function finiteNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return value;
}

export function normalizeDeadReckoningSample(sample, nowMs = Date.now()) {
  if (!sample || typeof sample !== 'object') return null;
  const measuredAt = finiteNumber(sample.measuredAt);
  const posX = finiteNumber(sample.posX);
  const posY = finiteNumber(sample.posY);
  const heading = finiteNumber(sample.heading);
  if (measuredAt === null || posX === null || posY === null || heading === null) return null;
  if (heading < 0 || heading > 360) return null;
  const ageMs = nowMs - measuredAt;
  if (ageMs < -DEAD_RECKONING_FRESHNESS_MS || ageMs >= DEAD_RECKONING_FRESHNESS_MS) {
    return null;
  }
  return { measuredAt, rawX: posX, rawY: posY, heading: heading === 360 ? 0 : heading };
}

function segmentMustBreak(previous, next) {
  const gapMs = next.measuredAt - previous.measuredAt;
  const distance = Math.hypot(next.rawX - previous.rawX, next.rawY - previous.rawY);
  if (gapMs > LONG_GAP_MS) return true;

  const allowedDistance = JUMP_BASE_M + (gapMs / 1000) * MAX_PLAUSIBLE_SPEED_MPS;
  if (distance > allowedDistance) return true;

  const previousRadius = Math.hypot(previous.rawX, previous.rawY);
  const currentRadius = Math.hypot(next.rawX, next.rawY);
  return previousRadius > RESET_PREVIOUS_RADIUS_M
    && currentRadius < RESET_CURRENT_RADIUS_M
    && distance > JUMP_BASE_M;
}

export function appendDeadReckoningSample(
  state,
  sample,
  nowMs = Date.now(),
  maxPoints = DEAD_RECKONING_MAX_POINTS,
) {
  const current = state?.origin ? state : createDeadReckoningState();
  const normalized = normalizeDeadReckoningSample(sample, nowMs);
  if (!normalized || (current.lastMeasuredAt !== null
      && normalized.measuredAt <= current.lastMeasuredAt)) return current;

  const origin = current.origin || { rawX: normalized.rawX, rawY: normalized.rawY };
  const point = {
    ...normalized,
    x: normalized.rawX - origin.rawX,
    y: normalized.rawY - origin.rawY,
    breakBefore: false,
  };
  const previous = current.points.at(-1);
  if (previous) point.breakBefore = segmentMustBreak(previous, point);

  let points;
  if (previous && !point.breakBefore
      && Math.hypot(point.x - previous.x, point.y - previous.y) < POSITION_DECIMATION_M) {
    // Replacing a nearly identical boundary point must not reconnect a path
    // that was intentionally split because of a gap, jump, or coordinate reset.
    point.breakBefore = previous.breakBefore;
    points = [...current.points.slice(0, -1), point];
  } else {
    const boundedMaximum = Math.max(1, Math.floor(maxPoints));
    points = [...current.points, point].slice(-boundedMaximum);
  }

  return { origin, points, lastMeasuredAt: normalized.measuredAt };
}

export function splitDeadReckoningSegments(points) {
  return (points || []).reduce((segments, point) => {
    if (segments.length === 0 || point.breakBefore) segments.push([]);
    segments.at(-1).push(point);
    return segments;
  }, []);
}

export function chooseDeadReckoningGridStep(extentMeters) {
  if (extentMeters <= 1) return 0.25;
  if (extentMeters <= 2) return 0.5;
  if (extentMeters <= 5) return 1;
  if (extentMeters <= 10) return 2;

  // Keep the number of SVG grid nodes bounded even when a valid but extreme
  // telemetry value reaches the backend's wide position limits.
  const rawStep = extentMeters / 8;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const niceMultiplier = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return niceMultiplier * magnitude;
}
