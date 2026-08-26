import { BrowserRouter, Routes, Route, Navigate } from "./router";
import React, {useCallback, useState, useEffect} from 'react';
import "./App.css";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Main from "./pages/Main";
import Status from "./pages/Status";
import Monitoring from "./pages/Monitoring";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import AuthSelect from "./pages/AuthSelect";
import AdminList from "./pages/AdminList";
import MissionAdd from "./pages/MissionAdd";
import RobotAdd from "./pages/RobotAdd";
import MissionRobotSelect from "./pages/MissionRobotSelect";
import { MissionProvider } from "./context/MissionContext";
import AdminControl from "./pages/AdminControl";
import { API_URL } from "./config";
import { clearStoredAuth, getTokenExpiration, isTokenValid, shouldLogoutForStorageEvent } from "./utils/auth";
import { stopRobotBeforeLogout } from "./utils/logout";
import SyncStatusBanner from "./components/SyncStatusBanner";

function App() {
  const [userRole, setUserRole] = useState(localStorage.getItem("userRole") || null);
  const [isLogin, setIsLogin] = useState(() => isTokenValid(localStorage.getItem("token")));
  const [user, setUser] = useState(localStorage.getItem("username") || null);
  const [isLive, setIsLive] = useState(false);
  const [assignmentReady, setAssignmentReady] = useState(
    () => localStorage.getItem("userRole") !== "OPERATOR"
  );

  const startStream = useCallback(()=>{
    setIsLive(true);
  }, []);


  const stopStream = useCallback(()=>{
    setIsLive(false);
  },[]);

  const [selection, setSelection] = useState(() => {
    const saved = sessionStorage.getItem("current_selection");
    if (saved && saved !== "undefined") {
      try {
        return JSON.parse(saved);
      } catch {
        return { missionId: null, zoneId: null, robotId: null };
      }
    }
    return { missionId: null, zoneId: null, robotId: null };
  });

  const stopBeforeLogout = useCallback((tokenOverride) => stopRobotBeforeLogout({
    robotId: selection?.robotId,
    token: tokenOverride || localStorage.getItem('token'),
  }), [selection?.robotId]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("userRole");
    const username = localStorage.getItem("username");

    if (!isLogin || !isTokenValid(token)) {
      if (token) clearStoredAuth();
      setIsLogin(false);
      setUserRole(null);
      setUser(null);
      setAssignmentReady(true);
      setSelection({ missionId: null, zoneId: null, robotId: null });
      setIsLive(false);
      return undefined;
    }

    setUserRole(role);
    setUser(username);

    const expiresAt = getTokenExpiration(token);
    // Give the STOP request network headroom, while keeping credentials valid until the
    // JWT's actual expiry. The expiry timer is intentionally independent of network I/O.
    const stopLeadMs = 3000;
    const remainingMs = Math.max(0, expiresAt - Date.now());
    const stopTimer = window.setTimeout(() => {
      void stopBeforeLogout(token);
    }, Math.max(0, remainingMs - stopLeadMs));
    const expiryTimer = window.setTimeout(() => {
      clearStoredAuth();
      setIsLogin(false);
    }, remainingMs);

    if (role !== "OPERATOR" || !username) {
      setAssignmentReady(true);
      return () => {
        window.clearTimeout(stopTimer);
        window.clearTimeout(expiryTimer);
      };
    }

    let cancelled = false;
    setAssignmentReady(false);
    const syncAssignment = async () => {
      try {
        const response = await fetch(
          `${API_URL}/missions/active-zone/${encodeURIComponent(username)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (response.status === 401 || response.status === 403) {
          clearStoredAuth();
          if (!cancelled) setIsLogin(false);
          return;
        }
        if (response.status === 204) {
          if (!cancelled && sessionStorage.getItem('assignment_pending') !== 'true') {
            setSelection({ missionId: null, zoneId: null, robotId: null });
            sessionStorage.removeItem("current_selection");
          }
        } else if (response.ok) {
          const active = await response.json();
          if (!cancelled) {
            setSelection(active);
            sessionStorage.setItem("current_selection", JSON.stringify(active));
            sessionStorage.removeItem("temp_select_step");
          }
        }
      } catch (error) {
        console.error("활성 배정 동기화 실패:", error);
      } finally {
        if (!cancelled) setAssignmentReady(true);
      }
    };

    void syncAssignment();
    const assignmentTimer = window.setInterval(syncAssignment, 5000);
    return () => {
      cancelled = true;
      window.clearTimeout(stopTimer);
      window.clearTimeout(expiryTimer);
      window.clearInterval(assignmentTimer);
    };
  }, [isLogin, stopBeforeLogout]);

  useEffect(() => {
    const activeToken = localStorage.getItem('token');
    const handleStorage = async (event) => {
      if (shouldLogoutForStorageEvent(event, activeToken)) {
        await stopBeforeLogout(activeToken);
        setIsLogin(false);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [isLogin, stopBeforeLogout]);

  //연결 종료
  const resetSelection = () => {
    setSelection({ missionId: null , zoneId: null, robotId: null });
    sessionStorage.removeItem("current_selection"); 
    sessionStorage.removeItem("temp_select_step");
  };

  const hasSelection = Boolean(selection.missionId && selection.zoneId && selection.robotId);
  const assignmentLoading = isLogin && userRole === "OPERATOR" && !assignmentReady;
  const loadingView = <div className="route_loading">배정 정보를 확인하고 있습니다...</div>;


  return (
    <MissionProvider authKey={isLogin ? localStorage.getItem("token") : ""}>

      <BrowserRouter> 
        <Header user={user} setUser={setUser} setIsLogin={setIsLogin} isLogin={isLogin}
          beforeLogout={stopBeforeLogout} />
        <SyncStatusBanner />

        

        <Routes>

          

          <Route 
            path="/missionadd" 
            element={isLogin && userRole === "ADMIN" ? <MissionAdd /> : <Navigate to="/" />} 
          />

          <Route 
            path="/robotadd" 
            element={isLogin && userRole === "ADMIN" ? <RobotAdd /> : <Navigate to="/" />} 
          />

          <Route path="/authselect" element={!isLogin ? <AuthSelect /> : <Navigate to="/" />} />

          <Route path="/signup" 
                element={!isLogin ? <Signup /> : <Navigate to="/" />} />

          <Route path="/login" element={!isLogin ? <Login setUser={setUser} setIsLogin={setIsLogin}/> : <Navigate to="/" />} />
        
          
          <Route path="/select" element={ 
            isLogin ? (
              userRole === "ADMIN" ? (
                <Navigate to="/" /> 
              ) : (
                assignmentLoading ? loadingView : hasSelection ? <Navigate to="/" /> : <MissionRobotSelect setSelection={setSelection} />
              )
            ) : <Navigate to="/login" />
          } />

          <Route path="/" element={
            isLogin ? (
              userRole === "ADMIN" ? (
                <MissionAdd /> // 시스템 관리자는 미션 등록이 메인
              ) : (
                assignmentLoading ? loadingView : hasSelection ? (
                  <Main
                    isLive={isLive}
                    selection={selection}
                    user={user}
                    resetSelection={resetSelection}
                  />
                ) : (
                  <Navigate to="/select" /> 
                )
              )
            ) : (
              <Navigate to="/authselect" />
            )
          } />

          <Route path="/status" 
                element={!isLogin ? <Navigate to="/login" /> : userRole === "ADMIN" ? <Status allowAll /> : assignmentLoading ? loadingView : hasSelection ? <Status missionId={selection.missionId} /> : <Navigate to="/select" />} />
          <Route path="/monitoring" 
            element={ !isLogin ? <Navigate to="/login" /> : userRole === "ADMIN" ? <Navigate to="/admin/control" /> : assignmentLoading ? loadingView : hasSelection ? (
            <Monitoring 
              isLive={isLive}
              selection={selection} // 로봇 정보 표시용
              resetSelection={resetSelection} // 연결 종료용
              startStream={startStream}
              stopStream={stopStream}/>
            ) : <Navigate to="/select" />} />

          <Route path="/adminlist" 
                element={isLogin && userRole === "ADMIN" ? <AdminList /> : <Navigate to="/" />}/>
                      
        <Route 
          path="/admin/control" 
          element={
            isLogin ? (
              userRole === "ADMIN" ? (
                <AdminControl />
              ) : (
                <Navigate to="/" /> // 일반 대원이 접근하면 메인으로 튕겨냄
              )
            ) : (
              <Navigate to="/login" /> // 로그인 안 했으면 로그인 창으로 튕겨냄
            )
          } 
        />
        <Route path="*" element={
          <main className="not_found_page">
            <h2>페이지를 찾을 수 없습니다.</h2>
            <p>주소를 확인하거나 ARES 홈으로 돌아가세요.</p>
            <a href="/">홈으로 이동</a>
          </main>
        } />
        </Routes>
        <Footer />
      </BrowserRouter>
    </MissionProvider>
  );
}

export default App;
