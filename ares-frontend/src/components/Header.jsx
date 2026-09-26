import React,{useState} from "react";
import { Link, NavLink } from "../router";
import { useNavigate } from "../router-hooks";
import {HiMenu, HiX} from "react-icons/hi";
import { clearStoredAuth } from "../utils/auth";

// ─── 공통 스타일 ──────────────────────────────────────────
const NAV_LINK = "block rounded-lg px-4 py-2.5 text-sm font-medium transition-colors duration-200";
const navClass = ({ isActive }) =>
    isActive
        ? `active ${NAV_LINK} bg-mint/10 text-mint`
        : `${NAV_LINK} text-ares-text/70 hover:bg-white/5 hover:text-mint`;

const BTN = "inline-flex items-center justify-center rounded-lg px-4 py-2 font-mono text-xs font-bold tracking-[1px] transition-colors duration-200";
const BTN_LOGIN = `${BTN} border border-mint/40 text-mint hover:bg-mint/10`;
const BTN_SIGNUP = `${BTN} bg-mint text-white hover:bg-mint-hover`;
const BTN_LOGOUT = `${BTN} cursor-pointer border border-white/15 text-ares-text/70 hover:border-danger/50 hover:text-danger disabled:cursor-wait disabled:opacity-55`;

function Header({user, setUser, isLogin, setIsLogin, beforeLogout}) {
    const [isOpen, setIsOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const userRole = localStorage.getItem("userRole");

    const navigate = useNavigate();

    // ─── 로직은 main 코드와 동일 ───
    const logoutHandler = async () => {
        if (!isLoggingOut && window.confirm("로그아웃 하시겠습니까?")) {
            setIsLoggingOut(true);
            const stopConfirmed = beforeLogout ? await beforeLogout() : true;
            clearStoredAuth();

            setUser(null);
            setIsLogin(false);
            alert(stopConfirmed
                ? "로그아웃 되었습니다."
                : "로봇 안전 정지 대기 후 로그아웃되었습니다.")
            navigate("/login");
            setIsLoggingOut(false);
        }
    };

    return (
        <header className="sticky top-0 z-1000 flex h-20 w-full items-center justify-between border-b border-mint/18 bg-ares-bg px-6 shadow-[0_4px_20px_rgba(0,0,0,0.4)] lg:px-[60px]">
            <div>
                <Link to="/">
                    <img src="../images/ares-logo-dark.png" alt="ares-logo" className="block h-[55px] w-auto" />
                </Link>
            </div>

            {/* 모바일 햄버거 */}
            <button
                type="button"
                aria-label={isOpen ? "메뉴 닫기" : "메뉴 열기"}
                aria-expanded={isOpen}
                onClick={()=> setIsOpen(!isOpen)}
                className="cursor-pointer text-ares-text transition-colors duration-200 hover:text-mint lg:hidden"
            >
                {isOpen ? <HiX size={30} /> : <HiMenu size={30} />}
            </button>

            {/* 메뉴: 모바일은 헤더 아래로 펼쳐지고, 데스크톱은 가로 배치 */}
            <nav
                className={`${isOpen ? "block" : "hidden"} absolute inset-x-0 top-20 border-b border-mint/18 bg-ares-surface shadow-[0_12px_24px_rgba(0,0,0,0.5)] lg:static lg:block lg:border-0 lg:bg-transparent lg:shadow-none`}
            >
                <ul className="flex flex-col gap-1 p-4 lg:flex-row lg:items-center lg:gap-1 lg:p-0">
                    {isLogin && userRole === "OPERATOR" &&(
                        <>
                            <li>
                                <NavLink to="/status" className={navClass} onClick={()=> setIsOpen(false)}>
                                    탐지 인원 현황
                                </NavLink>
                            </li>
                            <li>
                                <NavLink to="/monitoring" className={navClass} onClick={()=>setIsOpen(false)}>
                                    실시간 모니터링 및 로봇조종
                                </NavLink>
                            </li>
                        </>
                    )}

                    {isLogin && userRole === "ADMIN" && (
                        <>
                            <li>
                                <NavLink to="/admin/control" className={navClass} onClick={() => setIsOpen(false)}>
                                    관제 대시보드
                                </NavLink>
                            </li>
                            <li>
                                <NavLink to="/missionadd" className={navClass} onClick={()=>setIsOpen(false)}>
                                    미션 등록
                                </NavLink>
                            </li>
                            <li>
                                <NavLink to="/robotadd" className={navClass} onClick={()=>setIsOpen(false)}>
                                    로봇 등록
                                </NavLink>
                            </li>
                            <li>
                                <NavLink to="/adminlist" className={navClass} onClick={()=>setIsOpen(false)}>
                                    관리자 설정
                                </NavLink>
                            </li>
                        </>
                    )}

                    {/* 모바일 전용 버튼 영역 */}
                    <li className="mt-2 border-t border-white/8 pt-3 lg:hidden">
                        {isLogin ? (
                            <button onClick={logoutHandler} disabled={isLoggingOut} className={`${BTN_LOGOUT} w-full`}>
                                {isLoggingOut ? "안전 정지 중..." : "로그아웃"}
                            </button>
                        ) : (
                            <div className="flex gap-2">
                                <Link to="/login" onClick={() => setIsOpen(false)} className={`${BTN_LOGIN} flex-1`}>로그인</Link>
                                <Link to="/signup" onClick={() => setIsOpen(false)} className={`${BTN_SIGNUP} flex-1`}>회원가입</Link>
                            </div>
                        )}
                    </li>
                </ul>
            </nav>

            {/* 데스크톱 전용 버튼 영역 */}
            <div className="hidden items-center lg:flex">
                {isLogin ? (
                    <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-2 font-mono text-sm text-ares-text/80">
                            <span className="inline-block size-1.5 rounded-full bg-mint shadow-[0_0_6px_rgba(0,215,204,0.8)]" />
                            {user}님
                        </span>
                        <button onClick={logoutHandler} disabled={isLoggingOut} className={BTN_LOGOUT}>
                            {isLoggingOut ? "안전 정지 중..." : "로그아웃"}
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center gap-2">
                        <Link to="/login" className={BTN_LOGIN}>로그인</Link>
                        <Link to="/signup" className={BTN_SIGNUP}>회원가입</Link>
                    </div>
                )}
            </div>
        </header>
    );
}

export default Header;