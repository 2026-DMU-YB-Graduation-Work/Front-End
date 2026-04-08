import { BrowserRouter, Routes, Route } from "react-router-dom"; 
import React, {useRef, useCallback, useState} from 'react';
import Header from "./components/Header";
import Footer from "./components/Footer";
import Main from "./pages/Main";
import Status from "./pages/Status";
import Monitoring from "./pages/Monitoring";
import Login from "./pages/Login";

function App() {
  const [user, setUser] = useState(null);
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
      <Header user={user} setUser={setUser}/>

      <Routes>
       
        <Route path="/" element={<Main isLive={isLive}/>} />
        <Route path="/status" element={<Status />} />
        <Route path="/monitoring" element={
          <Monitoring 
            isLive={isLive}
            imageSrc={VIDEO_URL}
            startStream={startStream}
            stopStream={stopStream}
        />} />
        <Route path="/login" element={<Login setUser={setUser}/>} />
      
      </Routes>
       <Footer />
    </BrowserRouter>
  );
}

export default App;