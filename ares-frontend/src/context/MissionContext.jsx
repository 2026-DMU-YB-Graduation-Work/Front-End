import React, { createContext, useState, useContext, useEffect } from 'react';

const MissionContext = createContext();


export function MissionProvider({ children }) {
  const [missions, setMissions] = useState(()=>{
    const savedMissions = localStorage.getItem('global_missions');
    if(savedMissions){
        return JSON.parse(savedMissions);
    }else{
        return[
        {
        id: 1,
        text: "[서울특별시 구로구 고척동] 내부 화재발생",
        date: "2026. 5. 8.",
        status:"대기중",
        zones: []
        },
        {
        id: 2,
        text: "[서울특별시 송파구 잠실동] 잠실역 근처 붕괴사고 발생",
        date: "2026. 5. 9.",
        status:"대기중",
        zones: []
        }
        ];
    }
  });
  
  useEffect(()=>{
    localStorage.setItem('global_missions', JSON.stringify(missions));
  },[missions]);
    

  //미션 등록
  const addMission = (fullMissionText) => {
    const newMission = {
      id: Date.now(),
      text: fullMissionText,
      date: new Date().toLocaleDateString(),
      status:"대기중",
      zones: []
    };
    setMissions(prev => [newMission, ...prev]);
  };

  //미션 삭제
  const deleteMission = (id) => {
    setMissions(prev => prev.filter(m => m.id !== id));
  };

  //미션 완료
  const completeMission = (missionId) => {
    setMissions(prev => prev.map(m => {
      if (Number(m.id) === Number(missionId)) {
        return { ...m, status: "완료" };
      }
      return m;
    }));
  };

  //구역 추가
  const addZoneToMission = (missionId, zoneName) => {
    setMissions(prev => prev.map(mission => {
      if (mission.id === missionId) {
        return {
          ...mission,
          zones: [...mission.zones, { zoneId: Date.now(), name: zoneName, operator: null }]
        };
      }
      return mission;
    }));
  };

  //구역삭제
  const deleteZoneFromMission = (missionId, zoneId) => {
  setMissions(prev => prev.map(mission => {
    if (mission.id === missionId) {
      return {
        ...mission,
        zones: mission.zones.filter(z => z.zoneId !== zoneId)
      };
    }
    return mission;
    }));
  };

  // 운영자 및 로봇 배정
  const assignOperatorAndRobot = (missionId, zoneId, operatorName) => {
    setMissions(prev => prev.map(m => {
      if (Number(m.id) === Number(missionId)) {
        const updateedZones = m.zones.map(z=>
            Number(z.zoneId) === Number(zoneId)
            ? {...z, operator : operatorName}
            : z
        );

        let nextStatus = m.status;

        if(operatorName){
            nextStatus="진행중";
        }else{
            const hasActiveZones = updateedZones.some(z=>z.operator!==null);
            if(!hasActiveZones){
                nextStatus="완료";
            }else{
                nextStatus="진행중";
            }
        }
        
        return {
          ...m,
          status:nextStatus,
          zones: updateedZones
        };
      }
      return m;
    }));
  };

  return (
    <MissionContext.Provider value={{ 
      missions, 
      addMission, 
      deleteMission, 
      addZoneToMission, 
      assignOperatorAndRobot,
      deleteZoneFromMission,
      completeMission 
    }}>
      {children}
    </MissionContext.Provider>
  );
}

export function useMissions() {
  return useContext(MissionContext);
}