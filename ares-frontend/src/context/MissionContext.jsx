import React, { createContext, useState, useContext } from 'react';

const MissionContext = createContext();

export function MissionProvider({ children }) {
  const [missions, setMissions] = useState([
    {
      id: 1,
      text: "[서울특별시 구로구 고척동] 내부 화재발생",
      date: "2026. 5. 8.",
      zones: []
    },
    {
      id: 2,
      text: "[서울특별시 송파구 잠실동] 잠실역 근처 붕괴사고 발생",
      date: "2026. 5. 9.",
      zones: []
    }
  ]);

  //미션 등록
  const addMission = (fullMissionText) => {
    const newMission = {
      id: Date.now(),
      text: fullMissionText,
      date: new Date().toLocaleDateString(),
      zones: []
    };
    setMissions(prev => [newMission, ...prev]);
  };

  //미션 삭제
  const deleteMission = (id) => {
    setMissions(prev => prev.filter(m => m.id !== id));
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
      if (m.id === missionId || m.id === Number(missionId)) {
        return {
          ...m,
          zones: m.zones.map(z => 
            z.zoneId === zoneId || z.zoneId === Number(zoneId) 
              ? { ...z, operator: operatorName } 
              : z
          )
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
      deleteZoneFromMission 
    }}>
      {children}
    </MissionContext.Provider>
  );
}

export function useMissions() {
  return useContext(MissionContext);
}