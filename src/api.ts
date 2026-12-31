import { clearStaticSession, dispatchStaticApi } from './utils/staticFallbackStore';

// Session token is kept strictly in JS/React memory (never in localStorage/sessionStorage).
let memoryToken: string | null = null;
let useStaticMode = false;

export function setAuthToken(token: string | null) {
  memoryToken = token;
  if (!token) {
    clearStaticSession();
  }
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function isStaticFallbackMode(): boolean {
  return useStaticMode;
}

export async function apiFetch<T = unknown>(url: string, options: RequestInit = {}): Promise<T> {
  if (useStaticMode) {
    return dispatchStaticApi<T>(url, options);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch {
    // No backend reachable (e.g. static Vercel deploy) -> seamlessly switch to local SHA-256 store
    useStaticMode = true;
    return dispatchStaticApi<T>(url, options);
  }

  const contentType = res.headers.get('content-type') || '';
  const isApiMissing =
    (res.status === 404 || res.status === 405) &&
    !contentType.includes('application/json');

  if (isApiMissing || (url.startsWith('/api/') && !contentType.includes('application/json') && res.ok)) {
    // Static SPA host returned index.html / 404 for /api/* route
    useStaticMode = true;
    return dispatchStaticApi<T>(url, options);
  }

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const errMsg =
      json && typeof json === 'object' && 'error' in json
        ? String((json as { error: unknown }).error)
        : `Terjadi kesalahan (HTTP ${res.status})`;
    throw new Error(errMsg);
  }
  return json as T;
}
