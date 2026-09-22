import { API_URL } from '../config';

export async function fetchSurvivors(missionId = null, { signal } = {}) {
  const token = localStorage.getItem('token');
  const endpoint = missionId
    ? `${API_URL}/survivors/mission/${encodeURIComponent(missionId)}`
    : `${API_URL}/survivors`;
  const response = await fetch(endpoint, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export function parseDetectionConfidence(value) {
  if (value == null || (typeof value === 'string' && value.trim() === '')) return null;
  const confidence = Number(value);
  return Number.isFinite(confidence) && confidence >= 0 && confidence <= 1
    ? confidence
    : null;
}

export function toPatient(mark, index = 0) {
  return {
    id: mark.id,
    name: `탐지 #${mark.id ?? mark.eventId ?? index + 1}`,
    robotId: mark.robotId,
    lat: mark.posX ?? '-',
    lng: mark.posY ?? '-',
    status: '사람 탐지',
    detectedAt: mark.detectedAt,
    detectionConfidence: parseDetectionConfidence(mark.detectionConfidence),
    priorityScore: parsePriorityScore(mark.priorityScore),
    priorityStatus: mark.priorityStatus,
    priorityReason: mark.priorityReason,
    priorityModel: mark.priorityModel,
    environment: mark.environment ?? null,
  };
}

export function parsePriorityScore(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
    ? value : null;
}

export const detectionTimestamp = (value) => {
  // The backend's LocalDateTime detection timestamps use Asia/Seoul.
  const text = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)
    && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? `${value}+09:00` : value;
  const parsed = typeof text === 'string' ? Date.parse(text) : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

export function sortPatients(patient, order = 'priority') {
  return [...patient].sort((left, right) => {
    if (order === 'priority') {
      const a = parsePriorityScore(left.priorityScore);
      const b = parsePriorityScore(right.priorityScore);
      if (a === null && b !== null) return 1;
      if (b === null && a !== null) return -1;
      if (a !== null && b !== null && a !== b) return b - a;
    }
    return detectionTimestamp(right.detectedAt) - detectionTimestamp(left.detectedAt)
      || String(left.id ?? left.name ?? '').localeCompare(String(right.id ?? right.name ?? ''), 'en', { numeric: true });
  });
}
