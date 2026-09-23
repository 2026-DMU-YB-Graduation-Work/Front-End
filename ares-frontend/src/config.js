const configuredBackendUrl = import.meta.env.VITE_BACKEND_URL?.trim();

export const BACKEND_URL = (
  configuredBackendUrl || `${window.location.protocol}//${window.location.hostname}:8086`
).replace(/\/+$/, '');

export const API_URL = `${BACKEND_URL}/api`;
