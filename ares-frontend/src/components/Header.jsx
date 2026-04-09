import React from "react";
import { Link, NavLink, useNavigate } from "react-router-dom"; 
import './Header.css';

function Header({user, setUser, isLogin, setIsLogin}) {
    const navigate = useNavigate();
    const logoutHandler = () => {
        if (window.confirm("로그아웃 하시겠습니까?")) {
            localStorage.removeItem("userName"); // 저장된 이름 삭제
            localStorage.removeItem("token");

            setUser(null); 
            setIsLogin(false);
            alert("로그아웃 되었습니다.")
            navigate("/login"); 
        }
    };

    return (
        <header className="header">
            <div className="header_logo">
                <Link to="/">ARES</Link>
            </div>
            
            <nav className="header_nav">
                <ul>
                    <li>
                        <NavLink to="/status" className={({ isActive }) => isActive ? "active" : ""}>
                            부상자 현황
                        </NavLink>
                    </li>
                    <li>
                        <NavLink to="/monitoring" className={({ isActive }) => isActive ? "active" : ""}>
                            실시간 모니터링 및 로봇조종
                        </NavLink>
                    </li>
                </ul>
            </nav>

            <div className="header_buttons">
                {isLogin ? (
                    <div className="user_menu">
                        <Link to="/profile" className="user_name_btn">
                            {user}님
                        </Link>
                        <button onClick={logoutHandler} className="logout_btn">
                            로그아웃
                        </button>
                    </div>
                ) : (
                    <Link to="/login" className="login_btn">로그인</Link>
                )}
            </div>
        </header>
    );
}

export default Header;