// ============================================================
// Auth helpers — token management & JWT decode
// ============================================================

const TOKEN_KEY = 'coral_bhd_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  const token = getToken();
  if (!token) return false;
  try {
    const payload = parseJwt(token);
    // Check expiry
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      clearToken();
      return false;
    }
    return true;
  } catch {
    clearToken();
    return false;
  }
}

export interface JwtPayload {
  sub: string;
  role: 'user' | 'admin';
  exp?: number;
  iat?: number;
  full_name?: string;
  email?: string;
}

function parseJwt(token: string): JwtPayload {
  const base64Url = token.split('.')[1];
  if (!base64Url) throw new Error('Invalid token');
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const jsonPayload = decodeURIComponent(
    atob(base64)
      .split('')
      .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  );
  return JSON.parse(jsonPayload) as JwtPayload;
}

export function getUserFromToken(): JwtPayload | null {
  const token = getToken();
  if (!token) return null;
  try {
    return parseJwt(token);
  } catch {
    return null;
  }
}

export function getUserRole(): 'user' | 'admin' | null {
  const payload = getUserFromToken();
  return payload?.role ?? null;
}
