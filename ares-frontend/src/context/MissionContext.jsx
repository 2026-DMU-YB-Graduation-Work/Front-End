/* eslint-disable react-hooks/set-state-in-effect, react-refresh/only-export-components */
import React, { createContext, useCallback, useState, useContext, useEffect, useMemo } from 'react';
import axios from 'axios';
import { API_URL } from '../config';

const MissionContext = createContext();
const API_BASE_URL = `${API_URL}/missions`;
const ROBOT_API_URL = `${API_URL}/robots`;

function getAuthHeader() {
  const token = localStorage.getItem("token");
  return token ? { "Authorization": `Bearer ${token}` } : {};
}

export function MissionProvider({ children, authKey }) {
    const [missions, setMissions] = useState([]);
    const [availableRobots, setAvailableRobots] = useState([]);
    const [syncErrors, setSyncErrors] = useState({ missions: null, robots: null });

    const fetchMissions = useCallback(async () => {
    try {
      const response = await axios.get(API_BASE_URL, {
        headers: getAuthHeader()
      });
      setMissions(response.data);
      setSyncErrors(prev => ({ ...prev, missions: null }));
    } catch (error) {
      console.error("백엔드 미션 목록 로드 실패:", error);
      setSyncErrors(prev => ({ ...prev, missions: "미션 목록 동기화 실패" }));
    }
  }, []);

  const fetchAvailableRobots = useCallback(async () => {
    try {
      const response = await axios.get(ROBOT_API_URL, {
        headers: getAuthHeader()
      });
      setAvailableRobots(response.data);
      setSyncErrors(prev => ({ ...prev, robots: null }));
    } catch (error) {
      console.error("백엔드 로봇 목록 로드 실패:", error);
      setSyncErrors(prev => ({ ...prev, robots: "로봇 상태 동기화 실패" }));
    }
  }, []);


  useEffect(() => {
    if (!authKey) {
      setMissions([]);
      setAvailableRobots([]);
      setSyncErrors({ missions: null, robots: null });
      return;
    }

    fetchMissions();
    fetchAvailableRobots();
    const interval = window.setInterval(() => {
      fetchMissions();
      fetchAvailableRobots();
    }, 5000);
    return () => window.clearInterval(interval);
  }, [authKey, fetchAvailableRobots, fetchMissions]);

  const addMission = useCallback(async (missionData) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/start`, missionData,
        {
            headers: getAuthHeader()
        }
      );
      setMissions(prev => [response.data, ...prev]);
      return response.data;
    } catch (error) {
      console.error("미션 등록 실패:", error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        alert("로그인 인증이 만료되었거나 권한이 없습니다. 다시 로그인해주세요.");
      } else {
        alert(error.response?.data || "서버 오류로 미션을 등록하지 못했습니다.");
      }
      throw error;
    }
  }, []);

  const deleteMission = useCallback(async (id) => {
  try {
    await axios.delete(
      `${API_BASE_URL}/${id}`,
      {
        headers: getAuthHeader()
      }
    );

    setMissions(prev => prev.filter(m => m.id !== id));
  } catch(error) {
    console.error("미션 삭제 실패:", error);
    alert(error.response?.data || "미션 삭제 중 오류가 발생했습니다.");
    throw error;
  }
  }, []);


  const completeMission = useCallback(async (missionId) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/${missionId}/end`,
        {},
        {
          headers: getAuthHeader()
        }
      );
      setMissions(prev => prev.map(m => m.id === missionId ? response.data : m));
    } catch (error) {
      console.error("미션 종료 처리 실패:", error);
      alert("미션 종료 처리 중 오류가 발생했습니다.");
      throw error;
    }
  }, []);

  const addZoneToMission = useCallback(async (missionId, zoneName) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/${missionId}/zones`, { zoneName },
        
        {
            headers: getAuthHeader()
        }
      );
      setMissions(prev => prev.map(mission => {
        if (mission.id === missionId) {
          return {
            ...mission,
            zones: [...(mission.zones || []), response.data]
          };
        }
        return mission;
      }));
      return response.data;
    } catch (error) {
      console.error("구역 추가 실패:", error);
      alert("구역 추가에 실패했습니다.");
      throw error;
    }
  }, []);

  const deleteZoneFromMission = useCallback(async (missionId, zoneId) => {
    try {
      await axios.delete(`${API_BASE_URL}/${missionId}/zones/${zoneId}`,
        {
            headers: getAuthHeader()
        }
      );
      setMissions(prev => prev.map(mission => {
        if (mission.id === missionId) {
          return {
            ...mission,
            zones: mission.zones.filter(z => z.id !== zoneId)
          };
        }
        return mission;
      }));
    } catch (error) {
      console.error("구역 원격 삭제 실패:", error);
      alert("구역 삭제 도중 오류가 발생했습니다.");
      throw error;
    }
  }, []);


  // 운영자 및 로봇 배정
  const assignOperatorAndRobot = useCallback(async (zoneId, operator, robotId) => {
  try {
    if (!operator && !robotId) {
      const response = await axios.put(
        `${API_BASE_URL}/zones/${zoneId}/release`,
        {},
        {
            headers: getAuthHeader()
        }
      );
      return response.data;
    }

    const response = await axios.put(
      `${API_BASE_URL}/zones/${zoneId}/assign`,
      {
        operator,
        robotId
      },
      {
            headers: getAuthHeader()
        }
    );

    return response.data;
  } catch (error) {
    console.error("구역 로봇 배정/해제 통신 실패:", error);
    throw error;
  }
  }, []);

  const checkActiveAssignment = useCallback(async (username) => {
  if (!username) return null;
  try {
    const response = await axios.get(`${API_BASE_URL}/active-zone/${encodeURIComponent(username)}`, {
      headers: getAuthHeader()
    });
    
    if (response.status === 200 && response.data) {
      // 배정 정보가 존재하면 { missionId, zoneId, robotId } 반환
      return response.data;
    }
    return null;
  } catch (error) {
    console.error("기존 배정 정보 조회 실패:", error);
    return null;
  }
  }, []);

  const syncError = useMemo(
    () => Object.values(syncErrors).filter(Boolean).join(" · "),
    [syncErrors]
  );

  const contextValue = useMemo(() => ({
    missions,
    availableRobots,
    fetchMissions,
    fetchAvailableRobots,
    addMission,
    deleteMission,
    addZoneToMission,
    assignOperatorAndRobot,
    deleteZoneFromMission,
    completeMission,
    checkActiveAssignment,
    syncError
  }), [
    missions,
    availableRobots,
    fetchMissions,
    fetchAvailableRobots,
    addMission,
    deleteMission,
    addZoneToMission,
    assignOperatorAndRobot,
    deleteZoneFromMission,
    completeMission,
    checkActiveAssignment,
    syncError
  ]);

  return (
    <MissionContext.Provider value={contextValue}>
      {children}
    </MissionContext.Provider>
  );
}

export function useMissions() {
  return useContext(MissionContext);
}
