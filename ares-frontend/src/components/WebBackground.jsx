// 배경에 깔리는 은은한 거미줄 — AuthSelect, Login 등에서 공통 사용
// 장식용이므로 클릭을 막지 않도록 pointer-events-none
const MINT = '#00d7cc';

export default function WebBackground() {
  const ANCHOR = { x: 50, y: -8 };
  const SPOKE_COUNT = 9;
  const SPOKE_LEN = 160;

  const spokes = Array.from({ length: SPOKE_COUNT }, (_, i) => {
    const angleDeg = -75 + i * (150 / (SPOKE_COUNT - 1));
    const rad = (angleDeg * Math.PI) / 180;
    return { dx: Math.sin(rad), dy: Math.cos(rad) };
  });

  const pointAt = (spoke, t) => ({
    x: ANCHOR.x + spoke.dx * SPOKE_LEN * t,
    y: ANCHOR.y + spoke.dy * SPOKE_LEN * t,
  });

  const RING_TS = [0.22, 0.42, 0.64, 0.88];

  return (
    <svg
      className="absolute! inset-0! w-full! h-full! max-w-none! pointer-events-none!"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <g stroke={MINT} strokeWidth="0.28" fill="none" opacity="0.38">
        {spokes.map((s, i) => {
          const end = pointAt(s, 1);
          return <line key={`spoke-${i}`} x1={ANCHOR.x} y1={ANCHOR.y} x2={end.x} y2={end.y} />;
        })}
        {RING_TS.map((t, ri) => {
          const pts = spokes.map((s) => pointAt(s, t));
          const d = pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
          return <path key={`ring-${ri}`} d={d} />;
        })}
      </g>
    </svg>
  );
}