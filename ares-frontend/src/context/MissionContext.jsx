/* eslint-disable react-hooks/set-state-in-effect, react-refresh/only-export-components */
import React, { createContext, useCallback, useState, useContext, useEffect, useMemo, useRef } from 'react';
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
  return <MissionSessionProvider key={authKey || 'signed-out'} authKey={authKey}>
    {children}
  </MissionSessionProvider>;
}

function MissionSessionProvider({ children, authKey }) {
    const [missions, setMissions] = useState([]);
    const [availableRobots, setAvailableRobots] = useState([]);
    const [syncErrors, setSyncErrors] = useState({ missions: null, robots: null });

    // Compare against the last completed request, so a poll slower than the
    // interval still advances the view. Epochs invalidate pre-mutation reads.
    const session = useRef({ authKey, active: true, missions: 0, robots: 0,
      missionsApplied: 0, robotsApplied: 0, missionEpoch: 0, robotEpoch: 0 });

    const fetchMissions = useCallback(async () => {
    if (!session.current.authKey || !session.current.active) return;
    const request = ++session.current.missions;
    const epoch = session.current.missionEpoch;
    try {
      const response = await axios.get(API_BASE_URL, {
        headers: getAuthHeader()
      });
      if (!session.current.active || epoch !== session.current.missionEpoch
          || request < session.current.missionsApplied) return;
      session.current.missionsApplied = request;
      setMissions(response.data);
      setSyncErrors(prev => ({ ...prev, missions: null }));
    } catch (error) {
      if (!session.current.active || epoch !== session.current.missionEpoch
          || request < session.current.missionsApplied) return;
      session.current.missionsApplied = request;
      console.error("백엔드 미션 목록 로드 실패:", error);
      setSyncErrors(prev => ({ ...prev, missions: "미션 목록 동기화 실패" }));
    }
  }, [session]);

  const fetchAvailableRobots = useCallback(async () => {
    if (!session.current.authKey || !session.current.active) return;
    const request = ++session.current.robots;
    const epoch = session.current.robotEpoch;
    try {
      const response = await axios.get(ROBOT_API_URL, {
        headers: getAuthHeader()
      });
      if (!session.current.active || epoch !== session.current.robotEpoch
          || request < session.current.robotsApplied) return;
      session.current.robotsApplied = request;
      setAvailableRobots(response.data);
      setSyncErrors(prev => ({ ...prev, robots: null }));
    } catch (error) {
      if (!session.current.active || epoch !== session.current.robotEpoch
          || request < session.current.robotsApplied) return;
      session.current.robotsApplied = request;
      console.error("백엔드 로봇 목록 로드 실패:", error);
      setSyncErrors(prev => ({ ...prev, robots: "로봇 상태 동기화 실패" }));
    }
  }, [session]);


  useEffect(() => {
    const lifetime = session.current;
    lifetime.active = true;
    setMissions([]);
    setAvailableRobots([]);
    setSyncErrors({ missions: null, robots: null });
    if (!authKey) return () => { lifetime.active = false; };

    fetchMissions();
    fetchAvailableRobots();
    const interval = window.setInterval(() => {
      fetchMissions();
      fetchAvailableRobots();
    }, 5000);
    return () => {
      lifetime.active = false;
      lifetime.missionEpoch += 1;
      lifetime.robotEpoch += 1;
      window.clearInterval(interval);
    };
  }, [authKey, session, fetchAvailableRobots, fetchMissions]);

  const addMission = useCallback(async (missionData) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/start`, missionData,
        {
            headers: getAuthHeader()
        }
      );
      if (!session.current.active) return;
      session.current.missionEpoch += 1;
      setMissions(prev => [response.data, ...prev.filter(m => m.id !== response.data.id)]);
      return response.data;
    } catch (error) {
      if (!session.current.active) throw error;
      console.error("미션 등록 실패:", error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        alert("로그인 인증이 만료되었거나 권한이 없습니다. 다시 로그인해주세요.");
      } else {
        alert(error.response?.data || "서버 오류로 미션을 등록하지 못했습니다.");
      }
      throw error;
    }
  }, [session]);

  const deleteMission = useCallback(async (id) => {
  try {
    await axios.delete(
      `${API_BASE_URL}/${id}`,
      {
        headers: getAuthHeader()
      }
    );

    if (!session.current.active) return;
    session.current.missionEpoch += 1;
    setMissions(prev => prev.filter(m => m.id !== id));
  } catch(error) {
    if (!session.current.active) throw error;
    console.error("미션 삭제 실패:", error);
    alert(error.response?.data || "미션 삭제 중 오류가 발생했습니다.");
    throw error;
  }
  }, [session]);


  const completeMission = useCallback(async (missionId) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/${missionId}/end`,
        {},
        {
          headers: getAuthHeader()
        }
      );
      if (!session.current.active) return;
      session.current.missionEpoch += 1;
      setMissions(prev => prev.map(m => m.id === missionId ? response.data : m));
    } catch (error) {
      if (!session.current.active) throw error;
      console.error("미션 종료 처리 실패:", error);
      alert("미션 종료 처리 중 오류가 발생했습니다.");
      throw error;
    }
  }, [session]);

  const addZoneToMission = useCallback(async (missionId, zoneName) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/${missionId}/zones`, { zoneName },
        
        {
            headers: getAuthHeader()
        }
      );
      if (!session.current.active) return;
      session.current.missionEpoch += 1;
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
      if (!session.current.active) throw error;
      console.error("구역 추가 실패:", error);
      alert("구역 추가에 실패했습니다.");
      throw error;
    }
  }, [session]);

  const deleteZoneFromMission = useCallback(async (missionId, zoneId) => {
    try {
      await axios.delete(`${API_BASE_URL}/${missionId}/zones/${zoneId}`,
        {
            headers: getAuthHeader()
        }
      );
      if (!session.current.active) return;
      session.current.missionEpoch += 1;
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
      if (!session.current.active) throw error;
      console.error("구역 원격 삭제 실패:", error);
      alert("구역 삭제 도중 오류가 발생했습니다.");
      throw error;
    }
  }, [session]);


  // 운영자 및 로봇 배정
  const assignOperatorAndRobot = useCallback(async (zoneId, operator, robotId) => {
    try {
      const releasing = !operator && !robotId;
      const response = await axios.put(
        `${API_BASE_URL}/zones/${zoneId}/${releasing ? 'release' : 'assign'}`,
        releasing ? {} : { operator, robotId },
        { headers: getAuthHeader() }
      );
      if (!session.current.active) return;
      session.current.missionEpoch += 1;
      session.current.robotEpoch += 1;
      // The mutation has completed. Background list refresh must not delay its
      // caller's completion while a separate GET is slow or unavailable.
      void fetchMissions();
      void fetchAvailableRobots();
      return response.data;
    } catch (error) {
      console.error("구역 로봇 배정/해제 통신 실패:", error);
      throw error;
    }
  }, [session, fetchMissions, fetchAvailableRobots]);

  const checkActiveAssignment = useCallback(async (username) => {
  if (!username) return null;
  try {
    const response = await axios.get(`${API_BASE_URL}/active-zone/${encodeURIComponent(username)}`, {
      headers: getAuthHeader()
    });
    
    if (!session.current.active) return null;
    if (response.status === 200 && response.data) {
      // 배정 정보가 존재하면 { missionId, zoneId, robotId } 반환
      return response.data;
    }
    return null;
  } catch (error) {
    console.error("기존 배정 정보 조회 실패:", error);
    return null;
  }
  }, [session]);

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
