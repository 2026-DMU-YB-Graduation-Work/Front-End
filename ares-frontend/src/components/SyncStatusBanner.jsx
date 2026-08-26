import { useMissions } from '../context/MissionContext';

export default function SyncStatusBanner() {
  const { syncError } = useMissions();
  if (!syncError) return null;

  return (
    <div className="sync_error_banner" role="alert" aria-live="polite">
      {syncError} — 화면 정보가 최신 상태가 아닐 수 있습니다.
    </div>
  );
}
