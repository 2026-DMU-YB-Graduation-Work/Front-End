import { useMissions } from '../context/MissionContext';

export default function SyncStatusBanner() {
  const { syncError } = useMissions();
  if (!syncError) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      className="sticky top-20 z-999 flex items-center justify-center gap-2 border-b border-warning/40 bg-[#1a1408]/95 px-4 py-2.5 text-center font-mono text-xs font-bold text-warning backdrop-blur-sm"
    >
      <span className="inline-block size-1.5 shrink-0 rounded-full bg-warning animate-blink" />
      {syncError} — 화면 정보가 최신 상태가 아닐 수 있습니다.
    </div>
  );
}