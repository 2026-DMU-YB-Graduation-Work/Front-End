import React,{useState} from "react";
import { Link, NavLink } from "../router";
import { useNavigate } from "../router-hooks";
import './Header.css';
import {HiMenu, HiX} from "react-icons/hi";
import { clearStoredAuth } from "../utils/auth";

function Header({user, setUser, isLogin, setIsLogin, beforeLogout}) {
    const [isOpen, setIsOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const userRole = localStorage.getItem("userRole");

    const navigate = useNavigate();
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
        <header className="header">
            <div className="header_logo">
                <Link to="/">
                    <img src="../images/ares-logo.png" alt="ares-logo" />
                </Link>
            </div>

            <button type="button" className="hamburger" aria-label={isOpen ? "메뉴 닫기" : "메뉴 열기"}
                aria-expanded={isOpen} onClick={()=> setIsOpen(!isOpen)}>
                {isOpen ? <HiX size={30} /> : <HiMenu size={30} />}
            </button>
            
            <nav className={`header_nav ${isOpen ? "show" : ""}`}>
                <ul>
                    {isLogin && userRole === "OPERATOR" &&(
                        <>
                            <li>
                                <NavLink to="/status" 
                                className={({ isActive }) => isActive ? "active" : ""}
                                onClick={()=> setIsOpen(false)}
                                >
                                    탐지 인원 현황
                                </NavLink>
                            </li>
                            <li>
                                <NavLink to="/monitoring" 
                                className={({ isActive }) => isActive ? "active" : ""}
                                onClick={()=>setIsOpen(false)}
                                >
                                    실시간 모니터링 및 로봇조종
                                </NavLink>
                            </li>
                        </>
                    )}
                    
                    {isLogin && userRole === "ADMIN" && (
                        <>
                            <li>
                                <NavLink to="/admin/control"
                                className={({ isActive }) => isActive ? "active" : ""}
                                onClick={() => setIsOpen(false)}>
                                    관제 대시보드
                                </NavLink>
                            </li>
                            <li>
                                <NavLink to ="/missionadd"
                                className={({isActive})=> isActive ? "active" : ""}
                                onClick={()=>setIsOpen(false)}>
                                    미션 등록
                                </NavLink>
                            </li>
                            <li>
                                <NavLink to ="/robotadd"
                                className={({isActive})=> isActive ? "active" : ""}
                                onClick={()=>setIsOpen(false)}>
                                    로봇 등록
                                </NavLink>
                            </li>
                            <li>
                                <NavLink to ="/adminlist"
                                className={({isActive})=> isActive ? "active" : ""}
                                onClick={()=>setIsOpen(false)}>
                                    관리자 설정
                                </NavLink>
                            </li>
                        </>
                        
                    )}

                    <li className="mobile_buttons">
                        {isLogin ? (
                            <button 
                            onClick={logoutHandler} disabled={isLoggingOut} className="header_logout_btn"
                            >{isLoggingOut ? "안전 정지 중..." : "로그아웃"}</button>
                        ) : (
                            <div className="auth_button_group">
                                <Link to="/login" onClick={() => setIsOpen(false)} className="header_login_btn">로그인</Link>
                                <Link to="/signup" onClick={() => setIsOpen(false)} className="header_signup_btn">회원가입</Link>
                            </div>
                        )}
                    </li>
                </ul>
            </nav>

            <div className="header_buttons">
                {isLogin ? (
                    <div className="user_menu">
                        <span className="user_name_btn">
                            {user}님
                        </span>
                        <button onClick={logoutHandler} disabled={isLoggingOut} className="header_logout_btn">
                            {isLoggingOut ? "안전 정지 중..." : "로그아웃"}
                        </button>
                    </div>
                ) : (
                    <div className="auth_button_group">
                        <Link to="/login" className="header_login_btn">로그인</Link>
                        <Link to="/signup" className="header_signup_btn">회원가입</Link>
                    </div>
                )}
            </div>
        </header>
    );
}

export default Header;
