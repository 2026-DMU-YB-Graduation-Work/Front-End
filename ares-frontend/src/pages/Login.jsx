import { useState } from "react";
import "./Login.css";
import { useNavigate } from "react-router-dom";

function Login({setUser}){
    const [userid, setUserid] = useState("");
    const [password, setPassword] = useState("");
    const navigate = useNavigate();

    const loginHandler = (e) =>{
        e.preventDefault();
        if(userid === "admin" && password === "1234") {
            const name = "관리자";

            localStorage.setItem("userName", name);
            setUser(name);

            alert(`${name}님 환영합니다!`);

            navigate("/");
        } else {
            alert("아이디 또는 패스워드가 틀렸습니다.");
        }

    }
    return(
        <>
            <div className="login_container">
                <div className="login_wrap">
                    <h2>로그인</h2>
                    <p>관리자만 로그인 할 수 있습니다.</p>
                    <form onSubmit={loginHandler}>
                        <label>아이디</label>
                        <input 
                        type="text" 
                        value={userid}
                        onChange={(e)=>setUserid(e.target.value)}
                        />

                        <label>비밀번호</label>
                        <input 
                        type="password"
                        value={password}
                        onChange={(e)=>setPassword(e.target.value)}
                        />
                        <button type="submit" className="login_submit">로그인</button>
                    </form>
                    
                </div>
            </div>
        </>
    );
}
export default Login;