import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"; 
import React, {useCallback, useState} from 'react';
import Header from "./components/Header";
import Footer from "./components/Footer";
import Main from "./pages/Main";
import Status from "./pages/Status";
import Monitoring from "./pages/Monitoring";
import Login from "./pages/Login";
import Signup from "./pages/SignUp";
import AuthSelect from "./pages/AuthSelect";
import AdminList from "./pages/AdminList";
import MissionAdd from "./pages/MissionAdd";
import RobotAdd from "./pages/RobotAdd";

function App() {
  const userRole = localStorage.getItem("userRole");
  const [isLogin, setIsLogin] = useState(!!localStorage.getItem("token"));


  const [user, setUser] = useState(localStorage.getItem("username") || null);
  const [isLive, setIsLive] = useState(false); //현재 실시간 스트리밍 중 인지 확인하는 변수와 함수

  const VIDEO_URL = "http://localhost:5000/video_feed";

  const startStream = useCallback(()=>{
    setIsLive(true);
  }, []);


  const stopStream = useCallback(()=>{
    setIsLive(false);
  },[]);



  return (
    <BrowserRouter> 
      <Header user={user} setUser={setUser} setIsLogin={setIsLogin} isLogin={isLogin}/>

      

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

        <Route path="/login"
              element={!isLogin ? <Login setUser={setUser} setIsLogin={setIsLogin}/> : <Navigate to="/" />} />
      
        
        <Route path="/" 
              element={isLogin ? <Main isLive={isLive}/> : <Navigate to="/authselect" />} />
        <Route path="/status" 
              element={isLogin ? <Status /> : <Navigate to="/login" />} />
        <Route path="/monitoring" 
          element={ isLogin ? (
          <Monitoring 
            isLive={isLive}
            imageSrc={VIDEO_URL}
            startStream={startStream}
            stopStream={stopStream}/>
          ) : <Navigate to="/login" />} />

        <Route path="/adminlist" 
              element={isLogin ? <AdminList /> : <Navigate to="/login" />}/>
      </Routes>
       <Footer />
    </BrowserRouter>
  );
}

export default App;