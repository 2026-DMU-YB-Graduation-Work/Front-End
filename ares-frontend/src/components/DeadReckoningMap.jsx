import { useEffect, useMemo, useReducer } from 'react';
import {
  appendDeadReckoningSample,
  chooseDeadReckoningGridStep,
  createDeadReckoningState,
  splitDeadReckoningSegments,
} from '../utils/deadReckoning';

const SVG_WIDTH = 800;
const SVG_HEIGHT = 320;
const SVG_PADDING = 36;

// ─── 공통 스타일 ──────────────────────────────────────────
const PANEL = 'rounded-2xl border border-white/8 bg-ares-panel backdrop-blur-[10px] shadow-[0_12px_32px_rgba(0,0,0,0.35)]';
const METRIC_ROW = 'flex items-center justify-between border-b border-white/5 py-2 last:border-b-0';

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
  // ─── 로직은 main 코드와 동일 ───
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

  const isLive = Boolean(latest && fresh);

  return (
    <section className={`${PANEL} p-5`} aria-labelledby="dead-reckoning-title">
      {/* ─── 헤더 ─── */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[2px] text-mint/80">Dead reckoning demo</p>
          <h3 id="dead-reckoning-title" className="mt-1 text-base font-bold text-ares-text">명령 기반 추정 이동 경로</h3>
          <p className="mt-1.5 font-mono text-[11px] text-warning/80">
            관제 시작점을 (0, 0)으로 표시한 시연용 값입니다. 실제 위치·GPS·구조 좌표가 아닙니다.
          </p>
        </div>
        <button
          type="button"
          onClick={clearDisplayHistory}
          className="shrink-0 cursor-pointer rounded-lg border border-white/15 px-3.5 py-2 font-mono text-xs font-bold text-ares-text/70 transition-colors duration-200 hover:border-mint/50 hover:text-mint"
        >
          화면 경로 지우기
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
        {/* ─── 지도 ─── */}
        <div className="relative overflow-hidden rounded-xl border border-white/8 bg-ares-video">
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            role="img"
            aria-label="관제 시작점 기준 로봇 추정 이동 경로"
            data-testid="dead-reckoning-map"
            className="block h-auto w-full"
          >
            <rect width={SVG_WIDTH} height={SVG_HEIGHT} className="fill-ares-video" />
            {gridOffsets.map((offset) => {
              const vertical = geometry.project({ x: offset, y: 0 }).x;
              const horizontal = geometry.project({ x: 0, y: offset }).y;
              return (
                <g key={offset}>
                  <line x1={vertical} y1="0" x2={vertical} y2={SVG_HEIGHT} className="stroke-white/6" strokeWidth="1" />
                  <line x1="0" y1={horizontal} x2={SVG_WIDTH} y2={horizontal} className="stroke-white/6" strokeWidth="1" />
                </g>
              );
            })}
            <line x1={SVG_WIDTH / 2} y1="0" x2={SVG_WIDTH / 2} y2={SVG_HEIGHT} className="stroke-mint/25" strokeWidth="1.5" />
            <line x1="0" y1={SVG_HEIGHT / 2} x2={SVG_WIDTH} y2={SVG_HEIGHT / 2} className="stroke-mint/25" strokeWidth="1.5" />
            <circle cx={SVG_WIDTH / 2} cy={SVG_HEIGHT / 2} r="5" className="fill-ares-text/60" />
            <text x={SVG_WIDTH / 2 + 8} y={SVG_HEIGHT / 2 - 8} className="fill-ares-text/50 font-mono text-[12px]">원점</text>

            {geometry.segments.map((segment, index) => (
              <polyline
                key={`${segment[0]?.measuredAt ?? index}-${index}`}
                data-testid="dead-reckoning-segment"
                points={segment.map((point) => {
                  const projected = geometry.project(point);
                  return `${projected.x},${projected.y}`;
                }).join(' ')}
                fill="none"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-mint drop-shadow-[0_0_4px_rgba(0,215,204,0.6)]"
              />
            ))}

            {currentScreen && (
              <g data-testid="dead-reckoning-current" className={fresh ? '' : 'is_stale opacity-45'}>
                <circle cx={currentScreen.x} cy={currentScreen.y} r="14" className={fresh ? 'fill-mint/15' : 'fill-transparent'} />
                <circle
                  cx={currentScreen.x}
                  cy={currentScreen.y}
                  r="8"
                  strokeWidth="2"
                  className={fresh ? 'fill-mint stroke-ares-bg' : 'fill-ares-text/50 stroke-ares-bg'}
                />
                <line
                  x1={currentScreen.x}
                  y1={currentScreen.y}
                  x2={currentScreen.x + Math.cos(headingRadians) * arrowLength}
                  y2={currentScreen.y - Math.sin(headingRadians) * arrowLength}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className={fresh ? 'stroke-warning' : 'stroke-ares-text/50'}
                  data-testid="dead-reckoning-heading"
                />
                <polygon
                  points="17,-5 29,0 17,5"
                  transform={`translate(${currentScreen.x} ${currentScreen.y}) rotate(${-latest.heading})`}
                  className={fresh ? 'fill-warning' : 'fill-ares-text/50'}
                />
              </g>
            )}
          </svg>
          {!latest && (
            <p className="absolute inset-0 flex items-center justify-center font-mono text-[13px] text-ares-text/45">
              신선한 위치 데이터를 기다리는 중입니다.
            </p>
          )}
          <span className="absolute bottom-2.5 right-3 rounded-md border border-white/10 bg-black/60 px-2 py-1 font-mono text-[10px] text-ares-text/60">
            1칸 = {geometry.gridStep} m
          </span>
        </div>

        {/* ─── 수치 ─── */}
        <div className="flex flex-col gap-3" aria-live="polite">
          <span
            className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold ${
              isLive ? 'is_live border-safe/40 bg-safe/10 text-safe' : 'is_stale border-white/15 bg-white/4 text-ares-text/50'
            }`}
          >
            ● {!latest ? '데이터 대기' : fresh ? '추정 위치 수신 중' : '센서 지연'}
          </span>
          <dl className="rounded-lg border border-white/6 bg-white/3 px-3.5 py-1">
            <div className={METRIC_ROW}><dt className="font-mono text-xs text-ares-text/50">X</dt><dd className="font-mono text-sm font-bold text-ares-text">{formatMeters(latest?.x)}</dd></div>
            <div className={METRIC_ROW}><dt className="font-mono text-xs text-ares-text/50">Y</dt><dd className="font-mono text-sm font-bold text-ares-text">{formatMeters(latest?.y)}</dd></div>
            <div className={METRIC_ROW}><dt className="text-xs text-ares-text/50">방향</dt><dd className="font-mono text-sm font-bold text-warning">{latest ? `${latest.heading.toFixed(1)}°` : '-'}</dd></div>
            <div className={METRIC_ROW}><dt className="text-xs text-ares-text/50">표시점</dt><dd className="font-mono text-sm font-bold text-ares-text">{points.length} / 300</dd></div>
          </dl>
          <p className="font-mono text-[10px] leading-relaxed text-ares-text/40">방향 규약: 0°는 +X, 90°는 +Y입니다.</p>
          <p className="font-mono text-[10px] leading-relaxed text-ares-text/40">지우기는 브라우저의 화면 이력만 초기화하며 로봇 좌표와 DB는 변경하지 않습니다.</p>
        </div>
      </div>
    </section>
  );
}

export default DeadReckoningMap;