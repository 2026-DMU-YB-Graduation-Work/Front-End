export default function DetectionLoadStatus({ loading, error, updatedAt }) {
  return <div className="detection_load_status">
    {loading && <p role="status">탐지 기록을 불러오고 있습니다.</p>}
    {error && <p role="alert">{error}{updatedAt ? ' 아래는 마지막으로 받은 기록입니다.' : ''}</p>}
    {updatedAt && <p>마지막 갱신: {updatedAt.toLocaleTimeString('ko-KR')}</p>}
  </div>;
}
