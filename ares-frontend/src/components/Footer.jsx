import React from 'react';
import './Footer.css';
import footerLogo from '../images/DMUlogofooter.png';

// ARES 거미로봇 아이콘 - Header 로고랑 같은 마크, currentColor라 텍스트 색을 따라감
function AresSpiderMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M 42 38 L 26 26 L 8 30" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="26" cy="26" r="1.8" fill="currentColor" />
      <path d="M 58 38 L 74 26 L 92 30" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="74" cy="26" r="1.8" fill="currentColor" />
      <path d="M 42 45 L 22 38 L 5 40" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="38" r="1.8" fill="currentColor" />
      <path d="M 58 45 L 78 38 L 95 40" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="78" cy="38" r="1.8" fill="currentColor" />
      <path d="M 42 55 L 22 62 L 5 60" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="62" r="1.8" fill="currentColor" />
      <path d="M 58 55 L 78 62 L 95 60" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="78" cy="62" r="1.8" fill="currentColor" />
      <path d="M 42 62 L 26 74 L 8 70" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="26" cy="74" r="1.8" fill="currentColor" />
      <path d="M 58 62 L 74 74 L 92 70" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="74" cy="74" r="1.8" fill="currentColor" />
      <ellipse cx="50" cy="50" rx="9.5" ry="17" fill="currentColor" />
      <ellipse cx="50" cy="38" rx="6" ry="6" fill="currentColor" />
      <circle cx="50" cy="38" r="2" fill="#ffffff" />
    </svg>
  );
}

const Footer = () => {
  return (
    <footer className="footer-container">
      <div className="footer-content">

        <div className="footer-brand">
          <div className="brand-logo">
            <AresSpiderMark size={30} />
            <span>ARES</span>
          </div>
          <p className="brand-desc">자율 재난 대응 시스템</p>
        </div>

        <div className="footer-section">
          <h4>제작자</h4>
          <ul>
            <li>김동진 / 이봉준</li>
            <li>홍다은 / 서지연</li>
          </ul>
        </div>

        <div className="footer-section">
          <h4>Tech Stack</h4>
          <div className="tech-stack-lists">
            <ul>
              <li>React / Spring Boot</li>
              <li>MySQL / Raspberry Pi</li>
            </ul>
            <ul>
              <li>Arduino / YOLOv8</li>
              <li>WebSocket / MQTT</li>
            </ul>
          </div>
        </div>

        <div className="footer-university">
          <img src={footerLogo} alt="동양미래대학교" className="university-logo" />
          <span>동양미래대학교</span>
        </div>

      </div>

      <div className="footer-bottom">
        <p>© 2026 ARES Project. For educational purposes only.</p>
        <p>이 사이트는 학습용으로 제작되었으며 상업적 용도로 사용되지 않습니다.</p>
      </div>
    </footer>
  );
};

export default Footer;