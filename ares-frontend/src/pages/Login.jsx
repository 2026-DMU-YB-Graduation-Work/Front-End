import { useState } from "react";
import "./Login.css";
import { useNavigate } from "../router-hooks";
import { API_URL } from "../config";

function Login({setUser, setIsLogin}){
    const [userid, setUserid] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();

    const loginHandler = async (e) =>{
        e.preventDefault();
        if (submitting) return;
        setMessage("");
        setSubmitting(true);

        try{
            const response = await fetch(`${API_URL}/auth/login`, {
                method: "POST", 
                headers: {"Content-Type":"application/json"},
                body: JSON.stringify({
                    username:userid,
                    password:password
                })
            });

           
            
            if(response.ok){
                const data = await response.json();
                if (!data.token || !data.userId || !data.username || !data.role) {
                    setMessage("서버의 로그인 응답 형식이 올바르지 않습니다.");
                    return;
                }
                localStorage.setItem("userId", String(data.userId));
                localStorage.setItem("token", data.token);
                localStorage.setItem("username", data.username);
                localStorage.setItem("userRole", data.role);
                setIsLogin(true);
                setUser(data.username);
                setUserRole(data.role);
                navigate("/");
            }else{
                const error = await response.json().catch(() => ({}));
                setMessage(error.error || "아이디 또는 비밀번호를 확인해주세요.")
            }
        } catch(error){
            console.error("통신 에러: " ,error);
            setMessage("서버와 연결할 수 없습니다.");
        } finally {
            setSubmitting(false);
        }
    }
    return(
        <>
            <div className="login_container">
                <div className="login_wrap">
                    <h2>ARES</h2>
                    <p>승인된 시스템 관리자와 현장 운영자가 로그인할 수 있습니다.</p>
                    <form onSubmit={loginHandler}>
                        <label htmlFor="login-username">아이디</label>
                        <input 
                        id="login-username"
                        type="text" 
                        value={userid}
                        onChange={(e)=>setUserid(e.target.value)}
                        placeholder="아이디를 입력하세요."
                        autoComplete="username"
                        required
                        />

                        <label htmlFor="login-password">비밀번호</label>
                        <input 
                        id="login-password"
                        type="password"
                        value={password}
                        onChange={(e)=>setPassword(e.target.value)}
                        placeholder="비밀번호를 입력하세요."
                        autoComplete="current-password"
                        required
                        />

                        {message && <p className="error" role="alert">{message}</p>}
                        
                        <button type="submit" className="login_submit" disabled={submitting}>{submitting ? "로그인 중..." : "로그인"}</button>
                            
                        
                    </form>
                    
                </div>
            </div>
        </>
    );
}
export default Login;
