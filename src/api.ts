import { dispatchFirestoreApi } from './services/firestoreApi';

// Session state is managed by Firebase Auth (Google Sign-In).
export function setAuthToken(_token: string | null) {
  // Retained for compatibility with existing callers
}

export function getAuthToken(): string | null {
  return null;
}

export async function apiFetch<T = unknown>(url: string, options: RequestInit = {}): Promise<T> {
  return dispatchFirestoreApi<T>(url, options);
}
