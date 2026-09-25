import { useState } from "react";
import { useNavigate } from "react-router-dom";
import WebBackground from "../components/WebBackground";

const LABEL = "mb-1.5 ml-0.5 font-mono text-xs font-bold tracking-[0.5px] text-ares-text/60";
const FIELD =
    "w-full rounded-[10px] border border-white/15 bg-white/5 px-3.5 py-3 text-sm text-ares-text transition-all duration-200 placeholder:text-ares-text/35 focus:border-mint focus:shadow-[0_0_0_3px_rgba(0,215,204,0.15)] focus:outline-none";
const HELP = "mt-2 block font-mono text-xs";
const GROUP = "mb-[18px] flex flex-col text-left";

function Signup() {
    const [id, setId] = useState("");
    const [password, setPassword] = useState("");
    const [passwordCheck, setpasswordCheck] = useState("");
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [role, setRole] = useState("OPERATOR");
    const [message, setMessage] = useState("");

    const navigate = useNavigate();

    // ─── 로직은 기존 코드와 동일 ───
    const signupHandler = async (e) => {
        e.preventDefault();
        setMessage("");

        if (!id || !password || !name) {
            setMessage("모든 필드를 입력해주세요.");
            return;
        }

        // 비밀번호 체크
        if (password !== passwordCheck) {
            return;
        }

        try {
            const response = await fetch("http://localhost:8086/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username: id,
                    password: password,
                    passwordCheck: passwordCheck,
                    role: role,
                    name: name,
                    phone: phone
                })
            });

            if (response.ok) {
                alert("회원가입 요청이 완료되었습니다.");
                navigate("/login");
            } else {
                setMessage("회원가입에 실패했습니다. 다시 시도해주세요.");
            }
        } catch (error) {
            console.error("통신에러", error);
            setMessage("서버와 연결할 수 없습니다.");
        }
    };

    return (
        <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-ares-bg">
            <WebBackground />

            <section className="relative w-full max-w-[400px] overflow-hidden rounded-[26px] border border-mint/34 bg-white/3 px-8 py-[34px] text-center">
                {/* 스캔 라인 */}
                <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan" />

                <h2 className="mb-2.5 text-[26px] font-black tracking-[2px] text-ares-text">ARES</h2>
                <p className="mb-7 font-mono text-[13px] tracking-[0.2px] text-ares-text/60">
                    <span className="mr-1 text-mint">&gt;</span> 승인된 사용자만 회원가입 가능합니다
                    <span className="text-mint animate-blink">_</span>
                </p>

                <form onSubmit={signupHandler}>
                    <div className={GROUP}>
                        <label className={LABEL}>아이디</label>
                        <input
                            type="text"
                            value={id}
                            className={FIELD}
                            placeholder="아이디를 입력하세요"
                            onChange={(e) => setId(e.target.value)}
                        />
                    </div>

                    <div className={GROUP}>
                        <label className={LABEL}>비밀번호</label>
                        <input
                            type="password"
                            value={password}
                            className={FIELD}
                            placeholder="비밀번호를 입력하세요"
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>

                    <div className={GROUP}>
                        <label className={LABEL}>비밀번호 확인</label>
                        <input
                            type="password"
                            value={passwordCheck}
                            className={FIELD}
                            placeholder="비밀번호를 다시 입력하세요"
                            onChange={(e) => setpasswordCheck(e.target.value)}
                        />
                        {passwordCheck && password !== passwordCheck && (
                            <span className={`${HELP} text-danger`}>비밀번호가 일치하지 않습니다.</span>
                        )}
                        {passwordCheck && password === passwordCheck && (
                            <span className={`${HELP} text-safe`}>✓ 비밀번호가 일치합니다.</span>
                        )}
                    </div>

                    <div className={GROUP}>
                        <label className={LABEL}>이름</label>
                        <input
                            type="text"
                            value={name}
                            className={FIELD}
                            placeholder="이름을 입력하세요"
                            onChange={(e) => setName(e.target.value)}
                        />
                    </div>

                    <div className={GROUP}>
                        <label className={LABEL}>전화번호</label>
                        <input
                            type="text"
                            value={phone}
                            className={FIELD}
                            placeholder="전화번호를 입력하세요"
                            onChange={(e) => setPhone(e.target.value)}
                        />
                    </div>

                    <div className={GROUP}>
                        <label className={LABEL}>사용자 권한</label>
                        <div className="relative">
                            <select
                                name="role"
                                value={role}
                                onChange={(e) => setRole(e.target.value)}
                                className={`${FIELD} cursor-pointer appearance-none pr-10 [&>option]:bg-[#18181C] [&>option]:text-ares-text`}
                            >
                                <option value="OPERATOR">현장 관리자</option>
                                <option value="ADMIN">시스템 관리자</option>
                            </select>
                            {/* 드롭다운 화살표 */}
                            <svg
                                className="pointer-events-none absolute right-4 top-1/2 size-3.5 -translate-y-1/2 text-ares-text"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                            </svg>
                        </div>
                    </div>

                    {message && <p className={`${HELP} text-left text-danger`}>{message}</p>}

                    <button
                        type="submit"
                        className="mt-1.5 w-full cursor-pointer rounded-[10px] bg-mint p-3.5 font-mono text-sm font-bold uppercase tracking-[1.5px] text-white transition-[background-color,scale] duration-200 hover:bg-mint-hover active:scale-98"
                    >
                        회원가입 요청
                    </button>
                </form>
            </section>
        </main>
    );
}

export default Signup;