import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8086', // 백엔드 주소
});

// 모든 API 요청 직전에 실행되어 LocalStorage의 token을 헤더에 삽입
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token'); // Application탭의 'token' 키 값
    if (token) {
      config.headers.Authorization = `Bearer ${token}`; // 'Bearer ' 한 칸 띄우고 토큰 추가
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default api;