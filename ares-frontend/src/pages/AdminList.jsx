import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import WebBackground from "../components/WebBackground";

// ─── 공통 스타일 ──────────────────────────────────────────

// 원래 디자인의 "폴더형 탭" 구조 유지: 활성 탭이 아래 패널과 이어져 보임
const TAB = "relative flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-t-xl border border-b-0 px-6 py-3 font-mono text-sm font-semibold tracking-[0.5px] transition-colors duration-200";
const TAB_ON = "z-2 -mb-px border-mint/25 bg-ares-surface text-mint";
const TAB_OFF = "border-white/5 bg-white/3 text-ares-text/40 hover:bg-white/6 hover:text-ares-text/75";

const TABLE = "w-full border-collapse text-left text-sm";
const TH = "sticky top-0 z-1 border-b border-white/10 bg-ares-surface px-4 py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-ares-text/45";
const TR = "border-b border-white/5 transition-colors duration-150 hover:bg-mint/4";
const TD = "px-4 py-3.5 text-ares-text/80";
const TD_MONO = `${TD} font-mono text-[13px]`;

const BADGE_OP = "rounded-full border border-mint/40 bg-mint/12 px-2.5 py-0.5 font-mono text-[11px] font-bold text-mint";
const BADGE_ADMIN = "rounded-full border border-warning/40 bg-warning/12 px-2.5 py-0.5 font-mono text-[11px] font-bold text-warning";

const BTN = "cursor-pointer rounded-md border px-3 py-1.5 text-xs font-bold transition-colors duration-150";
const BTN_APPROVE = `${BTN} border-safe/40 bg-safe/10 text-safe hover:bg-safe/20`;
const BTN_REJECT = `${BTN} border-danger/40 bg-danger/10 text-danger hover:bg-danger/20`;
const BTN_CANCEL = `${BTN} border-white/10 bg-white/4 text-ares-text/60 hover:bg-white/8`;

function EmptyRow({ colSpan }) {
    return (
        <tr>
            <td colSpan={colSpan} className="py-12 text-center font-mono text-sm text-ares-text/40">
                해당하는 사용자가 없습니다.
            </td>
        </tr>
    );
}

function AdminList() {
    const navigate = useNavigate();
    const [users, setUsers] = useState([]);
    const [activeTab, setActiveTab] = useState("PENDING");
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState(null);
    const [selectedUsername, setSelectedUsername] = useState("");
    const [rejectReason, setRejectReason] = useState("");

    const userRole = localStorage.getItem("userRole");
    const token = localStorage.getItem("token");
    const API_BASE_URL = "http://localhost:8086/api/admin/users";

    const rejectReasons = [
        "미등록 직원",
        "존재하는 계정",
        "시스템 접근 권한 없음",
        "등록 정보 불일치"
    ];

    // ─── 로직은 기존 코드와 동일 ───
    const fetchAllUsers = () => {
        fetch(API_BASE_URL, {
            headers: { "Authorization": `Bearer ${token}` }
        })
        .then(res => {
            if (!res.ok) throw new Error("인증 실패");
            return res.json();
        })
        .then(data => setUsers(data))
        .catch(err => console.error("전체 유저 로드 실패:", err));
    };

    useEffect(() => {
        const storedRole = (userRole || "").trim().toUpperCase();

        if (storedRole !== "ADMIN") {
            alert("관리자만 접근 가능한 페이지입니다.");
            navigate("/");
            return;
        }

        fetchAllUsers();
    }, [userRole, navigate]);

    if (userRole !== "ADMIN") return null;

    // 승인 처리
    const approveHandler = (userId, username) => {
        if (window.confirm(`${username}님 사용자의 가입을 승인하시겠습니까?`)) {
            fetch(`${API_BASE_URL}/${userId}/approve`, {
                method: "POST",
                headers: { "Authorization": `Bearer ${token}` }
            })
            .then(res => {
                if (res.ok) {
                    alert("가입 승인을 완료했습니다.");
                    fetchAllUsers();
                } else {
                    alert("승인 처리 중 오류가 발생했습니다.");
                }
            })
            .catch(err => console.error("승인 요청 실패:", err));
        }
    };

    //거절 사유 모달 열기
    const rejectHandler = (userId) => {
        setSelectedUserId(userId);
        setRejectReason("");
        setShowRejectModal(true);
    };

    //거절 처리 확정
    const confirmReject = () => {
        if (!rejectReason) {
            alert("거절 사유를 선택해주세요.");
            return;
        }
        fetch(`${API_BASE_URL}/${selectedUserId}/reject`, {
            method: "POST",
            headers: { "Authorization": `Bearer ${token}` },
            body: JSON.stringify({ reason: rejectReason })
        })
        .then(res => {
            if (res.ok) {
                alert("가입 신청을 거절 처리했습니다.");
                setShowRejectModal(false); //모달 닫기
                fetchAllUsers(); // 거절 후 전체 목록 다시 갱신
            } else {
                alert("거절 처리 중 오류가 발생했습니다.");
            }
        })
        .catch(err => console.error("거절 요청 실패:", err));
    };

    const pendingUsers = users.filter(u => u.role === 'OPERATOR' && u.status === 'PENDING');
    const rejectedUsers = users.filter(u => u.role === 'OPERATOR' && u.status === 'REJECTED');
    const operatorUsers = users.filter(u => u.role === 'OPERATOR' && u.status === 'APPROVED');
    const adminUsers = users.filter(u => u.role === 'ADMIN');

    return (
        <div className="relative min-h-[calc(100vh-80px)] overflow-hidden bg-ares-bg px-10 pb-24 pt-10">
            <WebBackground />

            <div className="relative z-1 w-full">

                {/* ─── 헤더 ─── */}
                <div className="mb-8">
                    <span className="mb-2 inline-flex items-center gap-[7px] font-mono text-[10px] font-medium tracking-[2px] text-mint">
                        <span className="inline-block size-[7px] rounded-full bg-mint shadow-[0_0_8px_rgba(0,215,204,0.7)] animate-heartbeat" />
                        ACCESS CONTROL
                    </span>
                    <h2 className="mb-2 text-2xl font-extrabold tracking-[-0.2px] text-ares-text">관리자 설정</h2>
                    <p className="font-mono text-[13px] text-ares-text/60">
                        <span className="mr-1 text-mint">&gt;</span> 가입 요청을 승인하고 사용자 권한을 관리하세요
                        <span className="text-mint animate-blink">_</span>
                    </p>
                </div>

                {/* ─── 탭 ─── */}
                <div className="flex gap-1.5 overflow-x-auto">
                    <button
                        className={`${TAB} ${activeTab === "PENDING" ? TAB_ON : TAB_OFF}`}
                        onClick={() => setActiveTab("PENDING")}
                    >
                        가입 승인 대기
                        <span className="rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-white">
                            {pendingUsers.length}
                        </span>
                    </button>
                    <button
                        className={`${TAB} ${activeTab === "REJECTED" ? TAB_ON : TAB_OFF}`}
                        onClick={() => setActiveTab("REJECTED")}
                    >
                        가입 거절 목록
                    </button>
                    <button
                        className={`${TAB} ${activeTab === "OPERATOR" ? TAB_ON : TAB_OFF}`}
                        onClick={() => setActiveTab("OPERATOR")}
                    >
                        현장 관리자 목록
                    </button>
                    <button
                        className={`${TAB} ${activeTab === "ADMIN" ? TAB_ON : TAB_OFF}`}
                        onClick={() => setActiveTab("ADMIN")}
                    >
                        시스템 관리자 목록
                    </button>
                </div>

                {/* ─── 테이블 ─── */}
                <div className={`relative max-h-[500px] overflow-auto rounded-2xl rounded-tl-none border border-mint/25 bg-ares-surface p-6 shadow-[0_12px_32px_rgba(0,0,0,0.45)] [&::-webkit-scrollbar]:w-[3px] [&::-webkit-scrollbar-thumb]:rounded-sm [&::-webkit-scrollbar-thumb]:bg-mint/35`}>

                    {activeTab === "PENDING" && (
                        <table className={TABLE}>
                            <thead>
                                <tr>
                                    <th className={TH}>번호</th>
                                    <th className={TH}>ID</th>
                                    <th className={TH}>Role</th>
                                    <th className={TH}>요청 날짜</th>
                                    <th className={TH}>승인 여부</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pendingUsers.length > 0 ? pendingUsers.map(user => (
                                    <tr key={user.id} className={TR}>
                                        <td className={TD_MONO}>{user.id}</td>
                                        <td className={`${TD} font-semibold text-ares-text`}>{user.username}</td>
                                        <td className={TD}><span className={BADGE_OP}>{user.role}</span></td>
                                        <td className={TD_MONO}>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "-"}</td>
                                        <td className={TD}>
                                            <div className="flex gap-1.5">
                                                <button className={BTN_APPROVE} onClick={() => approveHandler(user.id, user.username)}>승인</button>
                                                <button className={BTN_REJECT} onClick={() => rejectHandler(user.id, user.username)}>거절</button>
                                            </div>
                                        </td>
                                    </tr>
                                )) : <EmptyRow colSpan={5} />}
                            </tbody>
                        </table>
                    )}

                    {activeTab === "REJECTED" && (
                        <table className={TABLE}>
                            <thead>
                                <tr>
                                    <th className={TH}>번호</th>
                                    <th className={TH}>ID</th>
                                    <th className={TH}>Role</th>
                                    <th className={TH}>요청 날짜</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rejectedUsers.length > 0 ? rejectedUsers.map(user => (
                                    <tr key={user.id} className={`${TR} opacity-70`}>
                                        <td className={TD_MONO}>{user.id}</td>
                                        <td className={`${TD} font-semibold text-ares-text line-through decoration-danger/60`}>{user.username}</td>
                                        <td className={TD}><span className={BADGE_OP}>{user.role}</span></td>
                                        <td className={TD_MONO}>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "-"}</td>
                                    </tr>
                                )) : <EmptyRow colSpan={4} />}
                            </tbody>
                        </table>
                    )}

                    {activeTab === "OPERATOR" && (
                        <table className={TABLE}>
                            <thead>
                                <tr>
                                    <th className={TH}>번호</th>
                                    <th className={TH}>ID</th>
                                    <th className={TH}>Role</th>
                                    <th className={TH}>요청 날짜</th>
                                    <th className={TH}>승인 날짜</th>
                                </tr>
                            </thead>
                            <tbody>
                                {operatorUsers.length > 0 ? operatorUsers.map(user => (
                                    <tr key={user.id} className={TR}>
                                        <td className={TD_MONO}>{user.id}</td>
                                        <td className={`${TD} font-semibold text-ares-text`}>{user.username}</td>
                                        <td className={TD}><span className={BADGE_OP}>{user.role}</span></td>
                                        <td className={TD_MONO}>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "-"}</td>
                                        <td className={TD_MONO}>{user.createdAt ? new Date(user.approvedAt).toLocaleDateString() : "-"}</td>
                                    </tr>
                                )) : <EmptyRow colSpan={5} />}
                            </tbody>
                        </table>
                    )}

                    {activeTab === "ADMIN" && (
                        <table className={TABLE}>
                            <thead>
                                <tr>
                                    <th className={TH}>번호</th>
                                    <th className={TH}>ID</th>
                                    <th className={TH}>Role</th>
                                    <th className={TH}>요청 날짜</th>
                                    <th className={TH}>승인 날짜</th>
                                </tr>
                            </thead>
                            <tbody>
                                {adminUsers.length > 0 ? adminUsers.map(user => (
                                    <tr key={user.id} className={TR}>
                                        <td className={TD_MONO}>{user.id}</td>
                                        <td className={`${TD} font-semibold text-ares-text`}>{user.username}</td>
                                        <td className={TD}><span className={BADGE_ADMIN}>{user.role}</span></td>
                                        <td className={TD_MONO}>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "-"}</td>
                                        <td className={TD_MONO}>{user.createdAt ? new Date(user.approvedAt).toLocaleDateString() : "-"}</td>
                                    </tr>
                                )) : <EmptyRow colSpan={5} />}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* ─── 거절 사유 선택 모달 ─── */}
            {showRejectModal && (
                <div className="fixed inset-0 z-1000 flex items-center justify-center bg-black/70 backdrop-blur-sm">
                    <div className="relative w-[400px] max-w-[90vw] overflow-hidden rounded-[20px] border border-danger/30 bg-ares-surface p-7 shadow-[0_24px_48px_rgba(0,0,0,0.6)]">
                        <h3 className="mb-1 text-[17px] font-extrabold text-ares-text">거절 사유 선택</h3>
                        <p className="mb-5 font-mono text-xs text-ares-text/45">
                            <span className="mr-1 text-danger">&gt;</span> 가입을 거절할 사유를 선택하세요
                        </p>

                        <div className="mb-6 flex flex-col gap-2">
                            {rejectReasons.map((reason, idx) => {
                                const isSelected = rejectReason === reason;
                                return (
                                    <label
                                        key={idx}
                                        className={`flex cursor-pointer items-center gap-3 rounded-[10px] border px-4 py-3 text-sm transition-colors duration-150 ${
                                            isSelected
                                                ? 'border-danger/50 bg-danger/10 text-ares-text'
                                                : 'border-white/10 bg-white/3 text-ares-text/70 hover:border-white/20'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="reason"
                                            value={reason}
                                            checked={isSelected}
                                            onChange={(e) => setRejectReason(e.target.value)}
                                            className="size-4 cursor-pointer accent-danger"
                                        />
                                        {reason}
                                    </label>
                                );
                            })}
                        </div>

                        <div className="flex justify-end gap-2">
                            <button className={BTN_CANCEL} onClick={() => setShowRejectModal(false)}>취소</button>
                            <button className={BTN_REJECT} onClick={confirmReject}>거절</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AdminList;