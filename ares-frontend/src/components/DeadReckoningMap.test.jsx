import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import DeadReckoningMap from './DeadReckoningMap';

function sample(overrides = {}) {
  return { measuredAt: Date.now(), posX: 10, posY: -4, heading: 0, ...overrides };
}

describe('DeadReckoningMap', () => {
  it('첫 신선 좌표를 관제 시작 원점으로 표시하고 추정값 경고와 축척을 제공한다', () => {
    render(<DeadReckoningMap sample={sample()} fresh />);
    expect(screen.getByText('명령 기반 추정 이동 경로')).toBeTruthy();
    expect(screen.getByText(/실제 위치·GPS·구조 좌표가 아닙니다/)).toBeTruthy();
    expect(screen.getAllByText('0.00 m')).toHaveLength(2);
    expect(screen.getByText(/1칸 = .* m/)).toBeTruthy();
  });

  it('Pi의 90도 +Y heading을 SVG 위쪽 화살표로 투영한다', () => {
    const view = render(<DeadReckoningMap sample={sample()} fresh />);
    view.rerender(<DeadReckoningMap
      sample={sample({ measuredAt: Date.now() + 1, posY: -3.9, heading: 90 })}
      fresh
    />);
    const heading = screen.getByTestId('dead-reckoning-heading');
    expect(Number(heading.getAttribute('y2'))).toBeLessThan(Number(heading.getAttribute('y1')));
  });

  it('stale 현재점을 구분하고 지우기는 현재점을 새 화면 원점으로만 재설정한다', () => {
    const now = Date.now();
    const view = render(<DeadReckoningMap sample={sample({ measuredAt: now })} fresh />);
    view.rerender(<DeadReckoningMap
      sample={sample({ measuredAt: now + 1, posX: 10.2 })}
      fresh={false}
    />);
    expect(screen.getByText('● 센서 지연')).toBeTruthy();
    expect(screen.getByText('0.20 m')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '화면 경로 지우기' }));
    expect(screen.getAllByText('0.00 m')).toHaveLength(2);
    expect(screen.getByText(/로봇 좌표와 DB는 변경하지 않습니다/)).toBeTruthy();
  });

  it('scope key가 바뀌어 remount되면 이전 로봇 경로를 즉시 재사용하지 않는다', () => {
    const now = Date.now();
    const view = render(<DeadReckoningMap key="one" sample={sample({ measuredAt: now })} fresh />);
    view.rerender(<DeadReckoningMap key="two" sample={null} fresh={false} />);
    expect(screen.getByText('신선한 위치 데이터를 기다리는 중입니다.')).toBeTruthy();
    expect(screen.queryByTestId('dead-reckoning-current')).toBeNull();
  });

  it('완전하지 않은 위치는 표시하지 않는다', () => {
    render(<DeadReckoningMap sample={{ measuredAt: Date.now(), posX: 1, posY: 2 }} fresh />);
    expect(screen.getByText('● 데이터 대기')).toBeTruthy();
  });

  it('극단적으로 큰 유효 좌표도 제한된 수의 SVG 격자로 렌더링한다', () => {
    const now = Date.now();
    const view = render(<DeadReckoningMap sample={sample({ measuredAt: now, posX: 0 })} fresh />);
    view.rerender(<DeadReckoningMap
      sample={sample({ measuredAt: now + 1, posX: 10_000 })}
      fresh
    />);

    expect(view.container.querySelectorAll('.dead_reckoning_grid').length).toBeLessThanOrEqual(32);
  });
});
