import { describe, expect, it } from 'vitest';
import { detectionTimestamp, parseDetectionConfidence, parsePriorityScore, sortPatients, toPatient } from './survivors';

describe('toPatient', () => {
  it('does not infer a medical condition from legacy survival data', () => {
    const patient = toPatient({ id: 7, survivalRate: 0.1, detectionConfidence: 0.91 });

    expect(patient.status).toBe('사람 탐지');
    expect(patient.detectionConfidence).toBe(0.91);
  });

  it('does not turn missing or invalid confidence into a misleading zero', () => {
    expect(parseDetectionConfidence(null)).toBeNull();
    expect(parseDetectionConfidence('')).toBeNull();
    expect(parseDetectionConfidence(1.1)).toBeNull();
    expect(parseDetectionConfidence('0.75')).toBe(0.75);
  });

  it('preserves the detection identity and server-calculated environmental evidence', () => {
    const mark = { id: 42, robotId: 'robot-1', priorityScore: 81.2, priorityStatus: 'SCORED',
      priorityModel: 'ENVIRONMENT_HEURISTIC_V1',
      environment: { temperature: 40, humidity: 65, gasLevel: 520, gasUnit: 'adc', measuredAt: 1000 } };
    expect(toPatient(mark, 0).name).toBe(toPatient(mark, 12).name);
    expect(toPatient(mark)).toEqual(expect.objectContaining({ name: '탐지 #42',
      robotId: 'robot-1', priorityScore: 81.2, environment: mark.environment }));
  });

  it('does not use confidence or legacy survival rate to fill missing priority', () => {
    expect(toPatient({ detectionConfidence: 0.99, survivalRate: 0.8 }).priorityScore).toBeNull();
    for (const value of [null, undefined, '', '80', true, NaN, Infinity, -1, 101]) {
      expect(parsePriorityScore(value)).toBeNull();
    }
    expect(parsePriorityScore(0)).toBe(0);
    expect(parsePriorityScore(100)).toBe(100);
  });

  it('sorts the full list before pagination without mutating input; missing scores follow valid zero', () => {
    const records = [
      { id: 1, priorityScore: null, detectedAt: '2026-09-17T10:00:00' },
      { id: 2, priorityScore: 0, detectedAt: '2026-09-17T09:00:00' },
      { id: 3, priorityScore: 75, detectedAt: '2026-09-17T08:00:00' },
    ];
    expect(sortPatients(records).map(item => item.id)).toEqual([3, 2, 1]);
    expect(sortPatients(records, 'latest').map(item => item.id)).toEqual([1, 2, 3]);
    expect(records.map(item => item.id)).toEqual([1, 2, 3]);
    expect(detectionTimestamp('2026-09-17T09:00:00')).toBe(Date.parse('2026-09-17T00:00:00Z'));
  });
});
