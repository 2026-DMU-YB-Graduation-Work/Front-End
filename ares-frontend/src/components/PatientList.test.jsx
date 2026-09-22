import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PatientList from './PatientList';

const record = (id, extra = {}) => ({
  id,
  name: `탐지 인원 ${id}`,
  robotId: `robot-${id}`,
  lat: id + 0.2,
  lng: id + 0.4,
  status: '사람 탐지',
  detectedAt: new Date(Date.UTC(2026, 8, 17, 0, id)).toISOString(),
  detectionConfidence: 0.91,
  priorityScore: id,
  ...extra,
});
const rows = () => within(screen.getByRole('region', { name: '탐지 기록 목록' })).getAllByRole('listitem');
const names = () => rows().map(row => row.querySelector('strong').textContent);
const clickNext = () => fireEvent.click(screen.getByRole('button', { name: '다음' }));

describe('탐지 인원 목록', () => {
  it('35개 기록을 우선순위순으로 10개씩 보여주고 마지막·첫 페이지로 이동한다', () => {
    render(<PatientList patient={Array.from({ length: 35 }, (_, index) => record(index + 1))} />);
    expect(rows()).toHaveLength(10);
    expect(names()[0]).toBe('탐지 인원 35');
    expect(screen.getByRole('status').textContent).toContain('전체 35건 · 검색 결과 35건 · 1–10번째 표시');
    expect(screen.getByRole('button', { name: '이전' }).disabled).toBe(true);
    clickNext(); clickNext(); clickNext();
    expect(rows()).toHaveLength(5);
    expect(names()[0]).toBe('탐지 인원 5');
    expect(screen.getByText('4 / 4 페이지')).toBeTruthy();
    expect(screen.getByRole('button', { name: '다음' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '첫 페이지' }));
    expect(names()[0]).toBe('탐지 인원 35');
  });

  it('유효 점수를 먼저 정렬하고 동점이면 최신 시각, 같은 시각이면 기록 번호로 정렬한다', () => {
    const sameTime = '2026-09-17T00:00:00Z';
    render(<PatientList patient={[
      record(4, { priorityScore: null }),
      record(3, { priorityScore: 8, detectedAt: sameTime }),
      record(2, { priorityScore: 8, detectedAt: sameTime }),
      record(1, { priorityScore: 8, detectedAt: '2026-09-17T01:00:00Z' }),
      record(5, { priorityScore: 0 }),
    ]} />);
    expect(names()).toEqual(['탐지 인원 1', '탐지 인원 2', '탐지 인원 3', '탐지 인원 5', '탐지 인원 4']);
    expect(screen.getByText('우선순위 점수 0')).toBeTruthy();
    expect(screen.getByText('평가 대기')).toBeTruthy();
    expect(screen.queryByText('위급')).toBeNull();
    fireEvent.change(screen.getByLabelText('정렬'), { target: { value: 'latest' } });
    expect(names()[0]).toBe('탐지 인원 1');
    expect(names()[1]).toBe('탐지 인원 5');
  });

  it('잘못된 점수나 누락값을 0점 또는 생존 확률로 표시하지 않는다', () => {
    render(<PatientList patient={[null, undefined, -1, NaN, Infinity, '12'].map((priorityScore, index) =>
      record(index + 1, { priorityScore, detectionConfidence: null }))} />);
    expect(screen.getAllByText('평가 대기')).toHaveLength(6);
    expect(screen.queryByText(/우선순위 점수/)).toBeNull();
    expect(screen.queryByText(/탐지 신뢰도/)).toBeNull();
    expect(screen.queryByText(/생존율/)).toBeNull();
  });

  it('탐지 시각·좌표·로봇·신뢰도를 표시한다', () => {
    render(<PatientList patient={[record(7)]} />);
    expect(screen.getByText('X : 7.2, Y : 7.4')).toBeTruthy();
    expect(screen.getByText('기록 #7 · 로봇 robot-7')).toBeTruthy();
    expect(screen.getByText('탐지 신뢰도 : 91.0%')).toBeTruthy();
    expect(rows()[0].querySelector('time').dateTime).toBe('2026-09-17T00:07:00.000Z');
  });

  it.each(['ROBOT-24', '24.2', '24.4', '탐지 인원 24', '24'])(
    '검색어 %s 로 기록을 찾고 첫 페이지로 돌아간다', query => {
      render(<PatientList patient={Array.from({ length: 35 }, (_, index) => record(index + 1))} />);
      clickNext();
      fireEvent.change(screen.getByLabelText('기록 검색'), { target: { value: query } });
      expect(names()).toEqual(['탐지 인원 24']);
      expect(screen.getByText('1 / 1 페이지')).toBeTruthy();
      expect(screen.getByRole('status').textContent).toContain('전체 35건 · 검색 결과 1건');
    },
  );

  it('검색 결과가 없으면 빈 목록과 비활성 페이지 버튼을 표시한다', () => {
    render(<PatientList patient={[record(1)]} />);
    fireEvent.change(screen.getByLabelText('기록 검색'), { target: { value: '없는 좌표' } });
    expect(screen.getByText('해당 조건의 탐지 기록이 없습니다.')).toBeTruthy();
    expect(screen.getByRole('button', { name: '다음' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: '이전' }).disabled).toBe(true);
  });

  it('같은 데이터의 API 갱신에서는 페이지를 유지하고 데이터 감소 시 페이지를 보정한다', () => {
    const initial = Array.from({ length: 35 }, (_, index) => record(index + 1));
    const { rerender } = render(<PatientList patient={initial} />);
    clickNext(); clickNext(); clickNext();
    rerender(<PatientList patient={initial.map(item => ({ ...item }))} />);
    expect(screen.getByText('4 / 4 페이지')).toBeTruthy();
    rerender(<PatientList patient={initial.slice(0, 12)} />);
    expect(screen.getByText('2 / 2 페이지')).toBeTruthy();
    expect(rows()).toHaveLength(2);
    rerender(<PatientList patient={initial} />);
    expect(screen.getByText('2 / 4 페이지')).toBeTruthy();
    rerender(<PatientList patient={[]} />);
    expect(screen.getByText('1 / 1 페이지')).toBeTruthy();
  });

  it('페이지 크기와 정렬을 바꾸면 첫 페이지로 이동한다', () => {
    render(<PatientList patient={Array.from({ length: 35 }, (_, index) => record(index + 1))} />);
    clickNext();
    fireEvent.change(screen.getByLabelText('페이지당 기록'), { target: { value: '20' } });
    expect(rows()).toHaveLength(20);
    expect(screen.getByText('1 / 2 페이지')).toBeTruthy();
    clickNext();
    fireEvent.change(screen.getByLabelText('정렬'), { target: { value: 'latest' } });
    expect(screen.getByText('1 / 2 페이지')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('페이지당 기록'), { target: { value: '50' } });
    expect(rows()).toHaveLength(35);
    expect(screen.getByText('1 / 1 페이지')).toBeTruthy();
  });

  it('평가 대기 기록은 별도로 찾을 수 있고 근거 센서값을 확인할 수 있다', () => {
    render(<PatientList patient={[
      record(1, { environment: { temperature: 40, humidity: 70, gasLevel: 600, gasUnit: 'adc' } }),
      record(2, { priorityScore: null }),
    ]} />);
    expect(screen.getByText('온도 40°C · 습도 70%')).toBeTruthy();
    expect(screen.getByText('가스 600 adc')).toBeTruthy();
    expect(screen.getByText(/평가 대기 1건/)).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: '평가 대기만 보기' }));
    expect(names()).toEqual(['탐지 인원 2']);
  });
  it('기존 프레임 시각과 온습도 읽기 시각을 별도로 표시한다', () => {
    const frameTime = Date.now();
    render(<PatientList patient={[record(1, { environment: {
      measuredAt: frameTime, dhtMeasuredAt: frameTime - 2000,
    } }), record(2)]} />);
    expect(screen.getByText(`센서 프레임: ${new Date(frameTime).toLocaleString('ko-KR')}`)).toBeTruthy();
    expect(screen.getByText(`온습도 측정: ${new Date(frameTime - 2000).toLocaleString('ko-KR')}`)).toBeTruthy();
    expect(screen.getByText('온습도 측정: 측정 시각 미확인')).toBeTruthy();
  });

});
