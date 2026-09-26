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

## 라우팅 의존성

React Router의 미해결 보안 권고를 제거하기 위해 라우터는 `wouter@3.10.0`으로 정확히
고정한다. 버전 변경 시 navigation 회귀 테스트와 `npm audit --omit=dev`를 함께 실행한다.
