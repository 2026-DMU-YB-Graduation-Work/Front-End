import { useState } from "react";
import { useNavigate } from "../router-hooks";
import { API_URL } from "../config";
import WebBackground from "../components/WebBackground";

// ─── 공통 스타일 ──────────────────────────────────────────
const GROUP = "mb-[18px] flex flex-col text-left";
const LABEL = "mb-1.5 ml-0.5 font-mono text-xs font-bold tracking-[0.5px] text-ares-text/60";
const FIELD =
    "w-full rounded-[10px] border border-white/15 bg-white/5 px-3.5 py-3 text-sm text-ares-text transition-all duration-200 placeholder:text-ares-text/35 focus:border-mint focus:shadow-[0_0_0_3px_rgba(0,215,204,0.15)] focus:outline-none";
const HELP = "mt-2 block font-mono text-xs";

function Signup(){
    const [id, setId] =useState("");
    const [password, setPassword] = useState("");
    const [passwordCheck, setpasswordCheck] = useState("");
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const navigate = useNavigate();

    // ─── 로직은 main 코드와 동일 ───
    const signupHandler = async (e) =>{
        e.preventDefault();
        if (submitting) return;
        setMessage("");

        if(!id.trim() || !password || !name.trim() || !phone.trim()){
            setMessage("모든 필드를 입력해주세요.");
            return;
        }

        if (password.length < 8 || new TextEncoder().encode(password).length > 72) {
            setMessage("비밀번호는 8자 이상, UTF-8 72바이트 이하로 입력해주세요.");
            return;
        }

        //비밀번호 체크
        if (password !== passwordCheck) {
            setMessage("비밀번호 확인이 일치하지 않습니다.");
            return;
        }

        setSubmitting(true);
        try{
            const response = await fetch(`${API_URL}/auth/register`,{
                method : "POST",
                headers: {
                    "Content-Type" : "application/json"
                },
                body : JSON.stringify({
                    username: id.trim(),
                    password: password,
                    passwordCheck: passwordCheck,
                    name: name.trim(),
                    phone: phone.trim()
                })
            });

            if(response.ok){
                alert("회원가입 요청이 완료되었습니다.");
                navigate("/login");
            }else{
                const error = await response.json().catch(() => ({}));
                setMessage(error.error || "회원가입에 실패했습니다. 다시 시도해주세요.");
            }

        }catch(error){
            console.error("통신에러", error);
            setMessage("서버와 연결할 수 없습니다.")
        } finally {
            setSubmitting(false);
        }
    }

    return(
        <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-ares-bg py-10">
            <WebBackground />

            <section className="relative w-full max-w-[400px] overflow-hidden rounded-[26px] border border-mint/34 bg-white/3 px-8 py-[34px] text-center">
                {/* 스캔 라인 */}
                <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />

                <h2 className="mb-2.5 text-[26px] font-black tracking-[2px] text-ares-text">ARES</h2>
                <p className="mb-7 font-mono text-[13px] leading-relaxed tracking-[0.2px] text-ares-text/60">
                    <span className="mr-1 text-mint">&gt;</span> 가입 신청 후 시스템 관리자의 승인이 필요합니다.
                    <span className="text-mint animate-blink">_</span>
                </p>

                <form onSubmit={signupHandler}>
                    <div className={GROUP}>
                        <label htmlFor="signup-username" className={LABEL}>아이디</label>
                        <input type="text"
                        id="signup-username"
                        name="username"
                        value={id}
                        className={FIELD}
                        placeholder="아이디를 입력하세요"
                        onChange={(e)=>setId(e.target.value)}
                        autoComplete="username"
                        required
                        />
                    </div>

                    <div className={GROUP}>
                        <label htmlFor="signup-password" className={LABEL}>비밀번호</label>
                        <input
                        id="signup-password"
                        type="password"
                        name="password"
                        value={password}
                        className={FIELD}
                        placeholder="비밀번호를 입력하세요"
                        onChange={(e)=>setPassword(e.target.value)}
                        autoComplete="new-password"
                        aria-describedby="signup-password-help"
                        required/>
                        <span id="signup-password-help" className={`${HELP} text-ares-text/60`}>
                            8자 이상, UTF-8 72바이트 이하 (영문·숫자 최대 72자, 한글 최대 24자)
                        </span>
                    </div>

                    <div className={GROUP}>
                        <label htmlFor="signup-password-check" className={LABEL}>비밀번호 확인</label>
                        <input
                        id="signup-password-check"
                        type="password"
                        name="passwordCheck"
                        value={passwordCheck}
                        className={FIELD}
                        placeholder="비밀번호를 다시 입력하세요"
                        onChange={(e) => setpasswordCheck(e.target.value)}
                        autoComplete="new-password"
                        required/>
                        {passwordCheck && password !== passwordCheck && (
                            <span className={`${HELP} text-danger`}>비밀번호가 일치하지 않습니다.</span>
                        )}
                        {passwordCheck && password === passwordCheck && (
                            <span className={`${HELP} text-safe`}>✓ 비밀번호가 일치합니다.</span>
                        )}
                    </div>

                    <div className={GROUP}>
                        <label htmlFor="signup-name" className={LABEL}>이름</label>
                        <input
                        id="signup-name"
                        type="text"
                        name="name"
                        value={name}
                        className={FIELD}
                        placeholder="이름을 입력하세요"
                        onChange={(e)=>setName(e.target.value)}
                        autoComplete="name"
                        required/>
                    </div>

                    <div className={GROUP}>
                        <label htmlFor="signup-phone" className={LABEL}>전화번호</label>
                        <input
                        id="signup-phone"
                        type="tel"
                        name="phone"
                        value={phone}
                        className={FIELD}
                        placeholder="전화번호를 입력하세요"
                        onChange={(e)=>setPhone(e.target.value)}
                        autoComplete="tel"
                        required/>
                    </div>

                    {message && <p className={`${HELP} mb-2 text-left text-danger`} role="alert">{message}</p>}

                    <button
                        type="submit"
                        disabled={submitting}
                        className="mt-1.5 w-full cursor-pointer rounded-[10px] bg-mint p-3.5 font-mono text-sm font-bold uppercase tracking-[1.5px] text-white transition-[background-color,scale] duration-200 hover:bg-mint-hover active:scale-98 disabled:cursor-wait disabled:opacity-60"
                    >
                        {submitting ? "요청 중..." : "회원가입 요청"}
                    </button>
                </form>
            </section>
        </main>
    );
}
export default Signup;