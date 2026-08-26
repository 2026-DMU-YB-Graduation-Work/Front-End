import { API_URL } from '../config';

export async function fetchSurvivors(missionId = null) {
  const token = localStorage.getItem('token');
  const endpoint = missionId
    ? `${API_URL}/survivors/mission/${encodeURIComponent(missionId)}`
    : `${API_URL}/survivors`;
  const response = await fetch(endpoint, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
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
    name: `탐지 인원 ${index + 1}`,
    lat: mark.posX ?? '-',
    lng: mark.posY ?? '-',
    status: '사람 탐지',
    detectedAt: mark.detectedAt,
    detectionConfidence: parseDetectionConfidence(mark.detectionConfidence),
  };
}
