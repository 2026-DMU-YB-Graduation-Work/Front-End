export function getTokenExpiration(token) {
  try {
    const [, payload] = token.split('.');
    if (!payload) return null;
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const decoded = JSON.parse(atob(padded));
    return typeof decoded.exp === 'number' ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenValid(token) {
  const expiresAt = token ? getTokenExpiration(token) : null;
  return Boolean(expiresAt && expiresAt > Date.now());
}

export function clearStoredAuth() {
  localStorage.removeItem('userId');
  localStorage.removeItem('username');
  localStorage.removeItem('userRole');
  localStorage.removeItem('token');
  localStorage.removeItem('ares_logs');
  localStorage.removeItem('ares_log');
  localStorage.removeItem('ares_patients');
  sessionStorage.clear();
}

export function shouldLogoutForStorageEvent(event, activeToken) {
  return event?.key === 'token' && (!event.newValue || event.newValue !== activeToken);
}
