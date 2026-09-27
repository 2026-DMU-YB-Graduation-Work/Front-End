import PatientList from '../components/PatientList';
import DetectionLoadStatus from '../components/DetectionLoadStatus';
import useSurvivors from '../hooks/useSurvivors';
import WebBackground from '../components/WebBackground';

function Status ({ missionId, allowAll = false }){
  // ─── 로직은 main 코드와 동일 ───
  const { patient, loading, error, updatedAt } = useSurvivors({ missionId, allowAll });

  const unavailable = error && !updatedAt;
  const badgeText = loading ? '조회 중' : unavailable ? '확인 불가' : `총 ${patient.length}건`;
  const badgeTone = loading
    ? 'border-warning/40 bg-warning/10 text-warning'
    : unavailable
      ? 'border-danger/40 bg-danger/10 text-danger'
      : 'border-mint/40 bg-mint/10 text-mint';

  return (
    <div className="relative min-h-[calc(100vh-80px)] overflow-hidden bg-ares-bg px-5 pb-24 pt-10">
      <WebBackground />

      <div className="relative z-1 mx-auto max-w-[1000px]">

        {/* ─── 헤더 ─── */}
        <div className="mb-8">
          <span className="mb-2 inline-flex items-center gap-[7px] font-mono text-[10px] font-medium tracking-[2px] text-mint">
            <span className="inline-block size-[7px] rounded-full bg-mint shadow-[0_0_8px_rgba(0,215,204,0.7)] animate-heartbeat" />
            {allowAll ? 'ALL MISSIONS' : 'DETECTION RECORDS'}
          </span>
          <h2 className="mb-2 text-2xl font-extrabold tracking-[-0.2px] text-ares-text">탐지 기록 및 구조 우선순위</h2>
          <p className="max-w-[720px] font-mono text-[13px] leading-relaxed text-ares-text/60">
            <span className="mr-1 text-mint">&gt;</span> 탐지 당시의 환경 참고점수가 높은 기록부터 확인합니다. 좌표는 로봇의 상대 추정 위치이며 동일 인물이 여러 번 기록될 수 있습니다.
          </p>
        </div>

        {/* ─── 목록 ─── */}
        <div className="relative overflow-hidden rounded-2xl border border-mint/25 bg-ares-panel p-6 shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-[10px]">
          <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />

          <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/8 pb-4">
            <h3 className="font-mono text-xs font-bold uppercase tracking-[1.5px] text-ares-text/70">탐지 위치·환경 기록</h3>
            <span className={`rounded-full border px-3 py-1 font-mono text-xs font-bold ${badgeTone}`}>
              {badgeText}
            </span>
          </div>

          <DetectionLoadStatus loading={loading} error={error} updatedAt={updatedAt} />

          {!allowAll && !missionId ? (
            <p className="py-12 text-center font-mono text-[13px] text-ares-text/45">미션을 선택하면 탐지 기록을 확인할 수 있습니다.</p>
          ) : !loading && !unavailable && <PatientList key={allowAll ? 'all' : missionId} patient={patient} />}
        </div>
      </div>
    </div>
  );
};

export default Status;