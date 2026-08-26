import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PatientList from './PatientList';

describe('탐지 인원 목록', () => {
  const detections = [{
    id: 7,
    name: '탐지 인원 1',
    lat: 1.2,
    lng: 3.4,
    status: '사람 탐지',
    detectionConfidence: 0.91,
  }];

  it('의료 상태를 추정하지 않고 탐지 필터에서도 기록을 유지한다', () => {
    render(<PatientList patient={detections} />);

    expect(screen.queryByText('위급')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '탐지' }));
    expect(screen.getByText('탐지 인원 1')).toBeTruthy();
    expect(screen.getByText('탐지 신뢰도 : 91.0%')).toBeTruthy();
  });

  it('신뢰도가 누락된 탐지에 0%를 표시하지 않는다', () => {
    render(<PatientList patient={[{ ...detections[0], detectionConfidence: null }]} />);
    expect(screen.queryByText(/탐지 신뢰도/)).toBeNull();
  });
});
