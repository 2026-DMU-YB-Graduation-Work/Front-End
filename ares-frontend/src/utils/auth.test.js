import { describe, expect, it } from 'vitest';
import { shouldLogoutForStorageEvent } from './auth';

describe('다중 탭 인증 동기화', () => {
  it('다른 탭에서 토큰을 삭제하면 현재 탭도 로그아웃한다', () => {
    expect(shouldLogoutForStorageEvent(
      { key: 'token', newValue: null }, 'active-token'
    )).toBe(true);
  });

  it('관계없는 저장소 변경에는 로그아웃하지 않는다', () => {
    expect(shouldLogoutForStorageEvent(
      { key: 'username', newValue: null }, 'active-token'
    )).toBe(false);
  });
});
