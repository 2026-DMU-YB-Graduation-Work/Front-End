import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import WebBackground from '../components/WebBackground';

const MINT = '#00d7cc';

function AuthSelect() {
  const navigate = useNavigate();
  const [state, setState] = useState('descend'); // descend -> land -> settle
  const [showOverlay, setShowOverlay] = useState(true);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const T = reduce
      ? { land: 80, settle: 220, hideOverlay: 450 }
      : { land: 950, settle: 1300, hideOverlay: 1650 };
    const timers = [
      setTimeout(() => setState('land'), T.land),
      setTimeout(() => setState('settle'), T.settle),
      setTimeout(() => setShowOverlay(false), T.hideOverlay),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const skip = () => {
    setState('settle');
    setShowOverlay(false);
  };

  const settled = state === 'settle';

  // 공통 버튼 스타일
  const btnBase =
    'w-full p-3.5 rounded-xl text-sm font-bold font-mono tracking-[1.5px] uppercase cursor-pointer transition-all duration-200 hover:-translate-y-0.5';

  // 금고문 공통 스타일
  const doorBase =
    'absolute inset-y-0 w-1/2 bg-ares-surface border border-mint/34 z-2 transition-transform duration-650 ease-[cubic-bezier(0.65,0,0.35,1)] delay-200';

  return (
    <main className="relative flex justify-center items-center w-full min-h-screen bg-ares-bg overflow-hidden">
      <WebBackground />

      {/* 최종 화면 - 처음부터 완성된 크기로 존재, 착지 후 페이드인만 됨 (레이아웃 크기 불변) */}
      <div
        className={`flex flex-col items-center w-fit mx-auto opacity-0 ${
          settled ? 'animate-block-in' : ''
        }`}
      >
        <div className="w-[46px] h-[34px] mb-3.5 overflow-hidden shrink-0">
          <SpiderLogoIcon />
        </div>

        <div className="relative w-[min(320px,86vw)] rounded-[26px] overflow-hidden">
          <div className="relative w-full px-7 py-[34px] bg-white/3 border border-mint/34 rounded-[26px] text-center overflow-hidden">
            {/* 스캔 라인 */}
            <div className="absolute inset-x-0 h-0.5 bg-linear-to-r from-transparent via-mint/34 to-transparent animate-scan pointer-events-none" />

            <h1 className="m-0 mb-2.5 text-[30px] font-black text-ares-text tracking-[2px]">
              ARES
            </h1>
            <p className="m-0 mb-[30px] text-[13px] font-mono text-ares-text/60 tracking-[0.2px]">
              <span className="text-mint mr-1">&gt;</span> 로봇 통합 관제 시스템에 접속합니다
              <span className="text-mint animate-blink">_</span>
            </p>

            <div className="flex flex-col gap-3.5">
              <button
                className={`${btnBase} bg-mint text-white hover:bg-mint-hover`}
                onClick={() => navigate('/login')}
              >
                로그인
              </button>

              <div className="flex items-center my-2 text-mint/34 text-[11px] font-mono tracking-[1px] before:content-[''] before:flex-1 before:h-px before:bg-mint/34 before:mx-2.5 after:content-[''] after:flex-1 after:h-px after:bg-mint/34 after:mx-2.5">
                <span>또는</span>
              </div>

              <button
                className={`${btnBase} bg-transparent text-ares-text/75 border border-white/15 hover:bg-white/6 hover:border-white/28`}
                onClick={() => navigate('/signup')}
              >
                회원가입
              </button>
            </div>

            <p className="mt-7 text-xs text-ares-text/40">A-RES v1.0.0 | 2026 Graduation Project</p>
          </div>

          {/* 금고문 - 착지 후 좌우로 열림 */}
          <div
            className={`${doorBase} left-0 rounded-l-[26px] border-r-0 ${
              settled ? '-translate-x-full' : ''
            }`}
          />
          <div
            className={`${doorBase} right-0 rounded-r-[26px] border-l-0 ${
              settled ? 'translate-x-full' : ''
            }`}
          />
        </div>
      </div>

      {/* 하강 오버레이 - 최종 화면과 완전히 분리된 별도 레이어, 착지 후 사라짐 */}
      {showOverlay && (
        <div
          className={`absolute inset-0 flex flex-col items-center pt-[20vh] transition-opacity duration-350 ${
            settled ? 'opacity-0 pointer-events-none cursor-default' : 'opacity-100 cursor-pointer'
          }`}
          onClick={state === 'descend' ? skip : undefined}
        >
          {/* 거미줄 실 */}
          <div
            className={`w-0.5 bg-white/35 transition-[height] duration-950 ease-[cubic-bezier(0.5,0,0.4,1)] ${
              state === 'descend' ? 'h-0' : 'h-[140px]'
            }`}
          />

          <div
            className={
              state === 'descend'
                ? '-mt-0.5 origin-top animate-spider-swing'
                : '-mt-0.5 origin-bottom animate-spider-land'
            }
          >
            <SpiderLogoIcon />
          </div>

          {state !== 'descend' && (
            <div className="absolute left-1/2 top-[calc(20vh+138px)] -translate-x-1/2 size-15 rounded-full border-[1.5px] border-[#00e5ff] animate-land-ring" />
          )}
        </div>
      )}
    </main>
  );
}

// 로고로 쓰는 거미 아이콘
function SpiderLogoIcon() {
  return (
    <svg
      className="block! w-[46px]! h-[34px]! max-w-none!"
      width="46"
      height="34"
      viewBox="0 0 46 34"
    >
      <g stroke={MINT} strokeWidth="2" strokeLinecap="round">
        <path d="M23 17 L5 5" fill="none" />
        <path d="M23 17 L4 17" fill="none" />
        <path d="M23 17 L8 28" fill="none" />
        <path d="M23 17 L2 11" fill="none" />
        <path d="M23 17 L41 5" fill="none" />
        <path d="M23 17 L42 17" fill="none" />
        <path d="M23 17 L38 28" fill="none" />
        <path d="M23 17 L44 11" fill="none" />
      </g>
      <ellipse cx="23" cy="18" rx="7.5" ry="9" fill={MINT} />
    </svg>
  );
}

export default AuthSelect;