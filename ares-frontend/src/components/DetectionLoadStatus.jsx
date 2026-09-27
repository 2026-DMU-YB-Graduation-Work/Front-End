export default function DetectionLoadStatus({ loading, error, updatedAt }) {
  return <div className="mb-3 flex flex-col gap-2 empty:mb-0">
    {loading && (
      <p role="status" className="flex items-center gap-2 font-mono text-xs text-mint">
        <span className="inline-block size-3.5 shrink-0 rounded-full border-2 border-mint/25 border-t-mint animate-spin" />
        탐지 기록을 불러오고 있습니다.
      </p>
    )}
    {error && (
      <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 font-mono text-xs text-danger">
        {error}{updatedAt ? ' 아래는 마지막으로 받은 기록입니다.' : ''}
      </p>
    )}
    {updatedAt && (
      <p className="flex items-center gap-1.5 font-mono text-[11px] text-ares-text/45">
        <span className={`inline-block size-1.5 rounded-full ${error ? 'bg-warning' : 'bg-safe animate-heartbeat'}`} />
        마지막 갱신: {updatedAt.toLocaleTimeString('ko-KR')}
      </p>
    )}
  </div>;
}