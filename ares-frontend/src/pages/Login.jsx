import { useState } from "react";
import { useNavigate } from "../router-hooks";
import { API_URL } from "../config";
import WebBackground from "../components/WebBackground";

const LABEL = "mb-1.5 ml-0.5 font-mono text-xs font-bold tracking-[0.5px] text-ares-text/60";
const INPUT =
    "mb-[18px] w-full rounded-[10px] border border-white/15 bg-white/5 px-3.5 py-3 text-sm text-ares-text transition-all duration-200 placeholder:text-ares-text/35 focus:border-mint focus:shadow-[0_0_0_3px_rgba(0,215,204,0.15)] focus:outline-none";

function Login({setUser, setIsLogin}){
    const [userid, setUserid] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();

    // ─── 로직은 main 코드와 동일 ───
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
        <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-ares-bg">
            <WebBackground />

            <div className="relative w-full max-w-[380px] overflow-hidden rounded-[26px] border border-mint/34 bg-white/3 px-7 py-[34px] text-center">
                {/* 스캔 라인 */}
                <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />

                <h2 className="mb-2.5 text-[28px] font-black tracking-[2px] text-ares-text">ARES</h2>
                <p className="mb-[30px] font-mono text-[13px] leading-relaxed tracking-[0.2px] text-ares-text/60">
                    <span className="mr-1 text-mint">&gt;</span> 승인된 시스템 관리자와 현장 운영자가 로그인할 수 있습니다.
                    <span className="text-mint animate-blink">_</span>
                </p>

                <form onSubmit={loginHandler} className="flex flex-col text-left">
                    <label htmlFor="login-username" className={LABEL}>아이디</label>
                    <input
                        id="login-username"
                        type="text"
                        value={userid}
                        onChange={(e)=>setUserid(e.target.value)}
                        placeholder="아이디를 입력하세요."
                        autoComplete="username"
                        required
                        className={INPUT}
                    />

                    <label htmlFor="login-password" className={LABEL}>비밀번호</label>
                    <input
                        id="login-password"
                        type="password"
                        value={password}
                        onChange={(e)=>setPassword(e.target.value)}
                        placeholder="비밀번호를 입력하세요."
                        autoComplete="current-password"
                        required
                        className={INPUT}
                    />

                    {message && (
                        <p className="-mt-1.5 mb-3.5 font-mono text-xs text-danger" role="alert">{message}</p>
                    )}

                    <button
                        type="submit"
                        disabled={submitting}
                        className="mt-1.5 w-full cursor-pointer rounded-[10px] bg-mint p-3.5 font-mono text-sm font-bold uppercase tracking-[1.5px] text-white transition-[background-color,scale] duration-200 hover:bg-mint-hover active:scale-98 disabled:cursor-wait disabled:opacity-60"
                    >
                        {submitting ? "로그인 중..." : "로그인"}
                    </button>
                </form>
            </div>
        </div>
    );
}
export default Login;