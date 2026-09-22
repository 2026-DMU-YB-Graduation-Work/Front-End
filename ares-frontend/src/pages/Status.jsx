import PatientList from '../components/PatientList';
import DetectionLoadStatus from '../components/DetectionLoadStatus';
import './Status.css';
import useSurvivors from '../hooks/useSurvivors';

function Status ({ missionId, allowAll = false }){
  const { patient, loading, error, updatedAt } = useSurvivors({ missionId, allowAll });
  
  return (
    <div className="status_container">
      <div className="status_header">
        <h2>탐지 기록 및 구조 우선순위</h2>
        <p>탐지 당시의 환경 참고점수가 높은 기록부터 확인합니다. 좌표는 로봇의 상대 추정 위치이며 동일 인물이 여러 번 기록될 수 있습니다.</p>
      </div>
      
      <div className="status_content">
       
        <div className="list_section">
          <div className="card_header">
            <h3>탐지 위치·환경 기록</h3>
            <span className="count_badge">{loading ? '조회 중' : error && !updatedAt ? '확인 불가' : `총 ${patient.length}건`}</span>
          </div>
          <DetectionLoadStatus loading={loading} error={error} updatedAt={updatedAt} />
          {!allowAll && !missionId ? <p>미션을 선택하면 탐지 기록을 확인할 수 있습니다.</p>
            : !loading && !(error && !updatedAt) && <PatientList key={allowAll ? 'all' : missionId} patient={patient} />}
        </div>
      </div>
      
    </div>
  );
};

export default Status;
