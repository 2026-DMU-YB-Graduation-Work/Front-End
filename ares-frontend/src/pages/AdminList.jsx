import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./AdminList.css";

function AdminList() {
    const navigate = useNavigate();
    const [users, setUsers] = useState([]);

    const userRole = localStorage.getItem("userRole");
    
    const [activeTab, setActiveTab] = useState("PENDING"); 

    useEffect(() => {
        
        const storedRole = (userRole || "").trim().toUpperCase();

        if (storedRole !== "ADMIN") {
            console.log("권한 불일치 - 현재 저장된 값:", storedRole); // 디버깅용
            alert("관리자만 접근 가능한 페이지입니다.");
            navigate("/"); 
            return;
        }

        fetch("http://localhost:8086/api/admin/users/pending", {
            headers: { "Authorization": `Bearer ${localStorage.getItem("token")}` }
        })
        .then(res => res.json())
        .then(data => setUsers(data))
        .catch(err => console.error("데이터 로드 실패:", err));
    }, [userRole, navigate]);

    if(userRole !== "ADMIN") return null;

    const approveHandler = (userId) => {
        alert(`${userId}번 현장 관리자 승인을 완료했습니다.`);
    };

    return (
        <div className="admin_container">
            <h2>관리자 설정</h2>

            <div className="tab_menu">
                <button 
                    className={activeTab === "PENDING" ? "tab_item active" : "tab_item"}
                    onClick={() => setActiveTab("PENDING")}
                >
                    가입 승인 대기 <span className="count_badge">{users.filter(u => u.role === 'OPERATOR').length}</span>
                </button>

                <button 
                    className={activeTab === "OPERATOR" ? "tab_item active" : "tab_item"}
                    onClick={() => setActiveTab("OPERATOR")}
                >
                    현장 관리자 목록
                </button>

                <button 
                    className={activeTab === "ADMIN" ? "tab_item active" : "tab_item"}
                    onClick={() => setActiveTab("ADMIN")}
                >
                    시스템 관리자 목록
                </button>
            </div>

            <div className="admin_section scrollable">
                
                {activeTab === "PENDING" && (
                    <table className="admin_table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Username</th>
                                <th>Role</th>
                                <th>요청 날짜</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.filter(u => u.role === 'OPERATOR').map(user => (
                                <tr key={user.id}>
                                    <td>{user.id}</td>
                                    <td>{user.username}</td>
                                    <td><span className="badge_op">{user.role}</span></td>
                                    <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                                    <td>
                                        <button className="approve_btn" onClick={() => approveHandler(user.id)}>승인</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                {activeTab === "OPERATOR" && (
                    <table className="admin_table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Username</th>
                                <th>Role</th>
                                <th>가입 날짜</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.filter(u => u.role === 'OPERATOR').map(user => (
                                <tr key={user.id}>
                                    <td>{user.id}</td>
                                    <td>{user.username}</td>
                                    <td><span className="badge_op">{user.role}</span></td>
                                    <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                {activeTab == "ADMIN" && (
                    <table className="admin_table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Username</th>
                                <th>Role</th>
                                <th>가입 날짜</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.filter(u => u.role === 'ADMIN').map(user => (
                                <tr key={user.id}>
                                    <td>{user.id}</td>
                                    <td>{user.username}</td>
                                    <td><span className="badge_admin">{user.role}</span></td>
                                    <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}  
                
            </div>
        </div>
    );
}

export default AdminList;