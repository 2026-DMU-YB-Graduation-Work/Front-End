import { describe, expect, it } from 'vitest';
import { parseDetectionConfidence, toPatient } from './survivors';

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
});
