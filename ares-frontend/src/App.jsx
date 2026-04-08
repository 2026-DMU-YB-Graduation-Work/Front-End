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
  const [imageSrc, setImageSrc] = useState("");
  const [isLive, setIsLive] = useState(false); //현재 실시간 스트리밍 중 인지 확인하는 변수와 함수
  const socketRef = useRef(null);

  const startStream = useCallback(()=>{
    if(socketRef.current) return;
    socketRef.current = new WebSocket("ws://localhost:9999");

    socketRef.current.onopen = () => setIsLive(true);
    socketRef.current.onmessage = (e)=>{
      setImageSrc(`data:image/jpeg;base64,${e.data}`);
    };
    socketRef.current.onclose = () =>{
      setIsLive(false);
      socketRef.current = null;
      setImageSrc("");
    }
  }, []);

  const stopStream = useCallback(()=>{
    if(socketRef.current) socketRef.current.close();
  },[]);



  return (
    <BrowserRouter> 
      <Header user={user} setUser={setUser}/>

      <Routes>
       
        <Route path="/" element={<Main isLive={isLive} imageSrc={imageSrc} />} />
        <Route path="/status" element={<Status />} />
        <Route path="/monitoring" element={
          <Monitoring 
            isLive={isLive}
            imageSrc={imageSrc}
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