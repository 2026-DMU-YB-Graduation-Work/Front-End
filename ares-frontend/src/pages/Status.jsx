import './Status.css';

function Status (){
  
  return (
    <div className="status_container">
      <div className="status_header">
        <h2>부상자 현황 및 실시간 위치</h2>
        <p>로봇이 탐색한 구역 내 부상자 좌표와 상태를 확인합니다.</p> 
      </div>
      
      <div className="status_content">
       
        <div className="map_section">
          <div className="map_canvas">
            <div className="map_info_tag">부상자 현황</div>
          </div>
        </div>

        
        <div className="list_section">
          <div className="card_header">
            <h3>부상자 명단</h3>
            <span className="count_badge">총 3명</span>
          </div>
          <div className="victim_table_wrapper">
            <table className="victim_table">
              <thead>
                <tr>
                  <th>이름</th>
                  <th>상태</th>
                  <th>위치</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>홍길동</td><td>위급</td><td>위도:34.555, 경도:54.2222</td>
                </tr>
                <tr>
                  <td>김말동</td><td>양호</td><td>위도:34.555, 경도:54.2222</td>
                </tr>
                <tr>
                  <td>김도넛</td><td>주의</td><td>위도:34.555, 경도:54.2222</td>
                </tr>
                
              </tbody>
            </table>
          </div>
        </div>
      </div>
      
    </div>
  );
};

export default Status;