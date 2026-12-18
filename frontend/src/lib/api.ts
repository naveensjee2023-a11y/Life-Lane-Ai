export const TOKEN_KEY = 'lifelane_token';
export const USER_KEY = 'lifelane_user';

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getStoredUser<T>(): T | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: unknown | null) {
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`/api${path}`, { ...init, headers });
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = text;
  }
  if (!response.ok) {
    let detail = 'Request failed';
    if (payload && typeof payload === 'object' && 'detail' in payload) {
      const rawDetail = (payload as { detail: unknown }).detail;
      detail = typeof rawDetail === 'string' ? rawDetail : JSON.stringify(rawDetail);
    }
    if (response.status === 401 && getToken()) window.dispatchEvent(new Event('lifelane:unauthorized'));
    throw new ApiError(response.status, detail);
  }
  return payload as T;
}

export function websocketUrl(token: string): string {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  if (configured) return `${configured}?token=${encodeURIComponent(token)}`;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
}

export function roleHome(role: string): string {
  const routes: Record<string, string> = {
    admin: '/app/admin',
    driver: '/app/ambulance',
    traffic: '/app/traffic',
    hospital_admin: '/app/hospital',
    doctor: '/app/doctor',
    nurse: '/app/nurse',
  };
  return routes[role] || '/app/dashboard';
}
