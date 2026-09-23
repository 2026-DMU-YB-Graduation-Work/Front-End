
import { useState } from "react";
import "./Signup.css";
import { useNavigate } from "../router-hooks";
import { API_URL } from "../config";

function Signup(){
    const [id, setId] =useState("");
    const [password, setPassword] = useState("");
    const [passwordCheck, setpasswordCheck] = useState("");
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const navigate = useNavigate();


    const signupHandler = async (e) =>{
        e.preventDefault();
        if (submitting) return;
        setMessage("");

        if(!id.trim() || !password || !name.trim() || !phone.trim()){
            setMessage("모든 필드를 입력해주세요.");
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
        <main className="signup_container">
            <section className="signup_card">
                <h2 className="signup_title">ARES</h2>
                <p>가입 신청 후 시스템 관리자의 승인이 필요합니다.</p>

                <form onSubmit={signupHandler}>
                    <div className="input_group">
                        <label htmlFor="signup-username">아이디</label>
                        <input type="text" 
                        id="signup-username"
                        name="username"
                        value={id}
                        className="id_input" 
                        placeholder="아이디를 입력하세요"
                        onChange={(e)=>setId(e.target.value)}
                        autoComplete="username"
                        required
                        />
                        
                    </div>
                    <div className="input_group">
                        <label htmlFor="signup-password">비밀번호</label>
                        <input 
                        id="signup-password"
                        type="password" 
                        name="password"
                        value={password}
                        className="pw_input" 
                        placeholder="비밀번호를 입력하세요"
                        onChange={(e)=>setPassword(e.target.value)}
                        autoComplete="new-password"
                        required/>
                    </div>
                    <div className="input_group">
                        <label htmlFor="signup-password-check">비밀번호 확인</label>
                        <input 
                        id="signup-password-check"
                        type="password" 
                        name="passwordCheck"
                        value={passwordCheck}
                        className="pw_input" 
                        placeholder="비밀번호를 다시 입력하세요"
                        onChange={(e) => setpasswordCheck(e.target.value)}
                        autoComplete="new-password"
                        required/>
                        {passwordCheck && password !== passwordCheck && (
                            <span className="error_msg">비밀번호가 일치하지 않습니다.</span>
                        )}
                        {passwordCheck && password === passwordCheck && (
                            <span className="success_msg">✓ 비밀번호가 일치합니다.</span>
                        )}
                    </div>

                    <div className="input_group">
                        <label htmlFor="signup-name">이름</label>
                        <input 
                        id="signup-name"
                        type="text" 
                        name="name"
                        value={name}
                        className="name_input" 
                        placeholder="이름을 입력하세요"
                        onChange={(e)=>setName(e.target.value)}
                        autoComplete="name"
                        required/>
                    </div>

                    <div className="input_group">
                        <label htmlFor="signup-phone">전화번호</label>
                        <input 
                        id="signup-phone"
                        type="tel"
                        name="phone"
                        value={phone}
                        className="phone_input" 
                        placeholder="전화번호를 입력하세요"
                        onChange={(e)=>setPhone(e.target.value)}
                        autoComplete="tel"
                        required/>
                    </div>

                    

                    {message && <p className="error_msg" role="alert">{message}</p>}

                    <button type="submit" className="signup_btn" disabled={submitting}>{submitting ? "요청 중..." : "회원가입 요청"}</button>
                </form>
            </section>
        </main>
    );
}
export default Signup;
