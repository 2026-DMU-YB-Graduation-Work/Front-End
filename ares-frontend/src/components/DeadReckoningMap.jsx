import { useEffect, useMemo, useReducer } from 'react';
import './DeadReckoningMap.css';
import {
  appendDeadReckoningSample,
  chooseDeadReckoningGridStep,
  createDeadReckoningState,
  splitDeadReckoningSegments,
} from '../utils/deadReckoning';

const SVG_WIDTH = 800;
const SVG_HEIGHT = 320;
const SVG_PADDING = 36;

function initialState(sample) {
  return appendDeadReckoningSample(createDeadReckoningState(), sample);
}

function pathReducer(state, action) {
  if (action.type === 'clear') return initialState(action.sample);
  if (action.type === 'sample') return appendDeadReckoningSample(state, action.sample);
  return state;
}

function formatMeters(value) {
  return Number.isFinite(value) ? `${value.toFixed(2)} m` : '-';
}

function DeadReckoningMap({ sample, fresh }) {
  const [pathState, dispatchPath] = useReducer(pathReducer, sample, initialState);
  const measuredAt = sample?.measuredAt;
  const posX = sample?.posX;
  const posY = sample?.posY;
  const heading = sample?.heading;

  useEffect(() => {
    dispatchPath({ type: 'sample', sample: { measuredAt, posX, posY, heading } });
  }, [measuredAt, posX, posY, heading]);

  const points = pathState.points;
  const latest = points.at(-1) || null;
  const geometry = useMemo(() => {
    const maximumCoordinate = points.reduce(
      (maximum, point) => Math.max(maximum, Math.abs(point.x), Math.abs(point.y)),
      0,
    );
    const extent = Math.max(1, maximumCoordinate * 1.15);
    const pixelsPerMeter = Math.min(
      (SVG_WIDTH - SVG_PADDING * 2) / (extent * 2),
      (SVG_HEIGHT - SVG_PADDING * 2) / (extent * 2),
    );
    const project = (point) => ({
      x: SVG_WIDTH / 2 + point.x * pixelsPerMeter,
      y: SVG_HEIGHT / 2 - point.y * pixelsPerMeter,
    });
    return {
      extent,
      gridStep: chooseDeadReckoningGridStep(extent),
      project,
      segments: splitDeadReckoningSegments(points),
    };
  }, [points]);

  const gridOffsets = [];
  for (let offset = geometry.gridStep; offset <= geometry.extent; offset += geometry.gridStep) {
    gridOffsets.push(offset, -offset);
  }
  const currentScreen = latest ? geometry.project(latest) : null;
  const arrowLength = 24;
  const headingRadians = latest ? latest.heading * Math.PI / 180 : 0;

  const clearDisplayHistory = () => {
    dispatchPath({ type: 'clear', sample });
  };

  return (
    <section className="dead_reckoning_card" aria-labelledby="dead-reckoning-title">
      <div className="dead_reckoning_header">
        <div>
          <p className="section_label">Dead reckoning demo</p>
          <h3 id="dead-reckoning-title">명령 기반 추정 이동 경로</h3>
          <p className="dead_reckoning_disclaimer">
            관제 시작점을 (0, 0)으로 표시한 시연용 값입니다. 실제 위치·GPS·구조 좌표가 아닙니다.
          </p>
        </div>
        <button type="button" className="dead_reckoning_clear" onClick={clearDisplayHistory}>
          화면 경로 지우기
        </button>
      </div>

      <div className="dead_reckoning_layout">
        <div className="dead_reckoning_canvas">
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            role="img"
            aria-label="관제 시작점 기준 로봇 추정 이동 경로"
            data-testid="dead-reckoning-map"
          >
            <rect width={SVG_WIDTH} height={SVG_HEIGHT} className="dead_reckoning_background" />
            {gridOffsets.map((offset) => {
              const vertical = geometry.project({ x: offset, y: 0 }).x;
              const horizontal = geometry.project({ x: 0, y: offset }).y;
              return (
                <g key={offset}>
                  <line x1={vertical} y1="0" x2={vertical} y2={SVG_HEIGHT} className="dead_reckoning_grid" />
                  <line x1="0" y1={horizontal} x2={SVG_WIDTH} y2={horizontal} className="dead_reckoning_grid" />
                </g>
              );
            })}
            <line x1={SVG_WIDTH / 2} y1="0" x2={SVG_WIDTH / 2} y2={SVG_HEIGHT} className="dead_reckoning_axis" />
            <line x1="0" y1={SVG_HEIGHT / 2} x2={SVG_WIDTH} y2={SVG_HEIGHT / 2} className="dead_reckoning_axis" />
            <circle cx={SVG_WIDTH / 2} cy={SVG_HEIGHT / 2} r="5" className="dead_reckoning_origin" />
            <text x={SVG_WIDTH / 2 + 8} y={SVG_HEIGHT / 2 - 8} className="dead_reckoning_origin_label">원점</text>

            {geometry.segments.map((segment, index) => (
              <polyline
                key={`${segment[0]?.measuredAt ?? index}-${index}`}
                data-testid="dead-reckoning-segment"
                points={segment.map((point) => {
                  const projected = geometry.project(point);
                  return `${projected.x},${projected.y}`;
                }).join(' ')}
                className="dead_reckoning_path"
              />
            ))}

            {currentScreen && (
              <g data-testid="dead-reckoning-current" className={fresh ? '' : 'is_stale'}>
                <circle cx={currentScreen.x} cy={currentScreen.y} r="8" className="dead_reckoning_current" />
                <line
                  x1={currentScreen.x}
                  y1={currentScreen.y}
                  x2={currentScreen.x + Math.cos(headingRadians) * arrowLength}
                  y2={currentScreen.y - Math.sin(headingRadians) * arrowLength}
                  className="dead_reckoning_heading"
                  data-testid="dead-reckoning-heading"
                />
                <polygon
                  points="17,-5 29,0 17,5"
                  transform={`translate(${currentScreen.x} ${currentScreen.y}) rotate(${-latest.heading})`}
                  className="dead_reckoning_heading_tip"
                />
              </g>
            )}
          </svg>
          {!latest && <p className="dead_reckoning_empty">신선한 위치 데이터를 기다리는 중입니다.</p>}
          <span className="dead_reckoning_scale">1칸 = {geometry.gridStep} m</span>
        </div>

        <div className="dead_reckoning_metrics" aria-live="polite">
          <span className={`dead_reckoning_freshness ${latest && fresh ? 'is_live' : 'is_stale'}`}>
            ● {!latest ? '데이터 대기' : fresh ? '추정 위치 수신 중' : '센서 지연'}
          </span>
          <dl>
            <div><dt>X</dt><dd>{formatMeters(latest?.x)}</dd></div>
            <div><dt>Y</dt><dd>{formatMeters(latest?.y)}</dd></div>
            <div><dt>방향</dt><dd>{latest ? `${latest.heading.toFixed(1)}°` : '-'}</dd></div>
            <div><dt>표시점</dt><dd>{points.length} / 300</dd></div>
          </dl>
          <p>방향 규약: 0°는 +X, 90°는 +Y입니다.</p>
          <p>지우기는 브라우저의 화면 이력만 초기화하며 로봇 좌표와 DB는 변경하지 않습니다.</p>
        </div>
      </div>
    </section>
  );
}

export default DeadReckoningMap;
