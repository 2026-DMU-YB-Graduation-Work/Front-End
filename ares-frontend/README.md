# ARES 관제 프론트엔드

## 요구 환경

- Node.js `20.19+`, `22.12+` 또는 `24+`
- npm `10+` 권장

Vite 8과 Vitest 4는 Node.js 18에서 실행되지 않는다. 설치 전에 `node --version`으로
버전을 확인한다.

## 실행 및 검증

```bash
npm ci
npm test
npm run lint
npm run build
npm audit --omit=dev
npm run dev
```

백엔드 주소는 `VITE_BACKEND_URL`로 지정하며, 생략하면 현재 브라우저 호스트의
`8086` 포트를 사용한다.

로봇 배정이 HTTP 409로 거절되면 화면에 서버의 거절 사유를 표시하고 미션·로봇 목록을
다시 조회한다. 온라인 표시만으로 배정 가능 상태를 보장하지 않는다. 서버는 하드웨어
준비, 최근 5초 이내 상태 수신 및 안전 정지 잠금도 확인한다. 안전 정지 잠금이 있으면
Pi·Arduino 연결을 복구하고 몸체를 지지한 뒤 관리자가 긴급 정지(STOP)를 수행해야 한다.
`POST /api/robots/{robotId}/command/stop`의 `result: APPLIED`로 완료를 확인한 뒤 다시
배정한다. DB 잠금값을 직접 변경하거나 통신 재연결만으로 잠금이 풀린다고 가정하지 않는다.

## 라우팅 의존성

React Router의 미해결 보안 권고를 제거하기 위해 라우터는 `wouter@3.10.0`으로 정확히
고정한다. 버전 변경 시 navigation 회귀 테스트와 `npm audit --omit=dev`를 함께 실행한다.
