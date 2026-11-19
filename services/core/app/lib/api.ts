export const TOKEN_KEY = "ats_token";

export function getToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(TOKEN_KEY, token);
  window.dispatchEvent(new Event("ats_auth_change"));
}

export function clearToken(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event("ats_auth_change"));
}

export interface ApiErrorShape {
  error?: {
    code?: string;
    message?: string;
  };
}

/**
 * Turns an API error response shape {"error": {"code", "message"}} into a readable message.
 */
export function apiErrorMessage(data: unknown, fallback = "An unexpected error occurred"): string {
  if (data && typeof data === "object" && "error" in data) {
    const err = (data as ApiErrorShape).error;
    if (err && typeof err.message === "string" && err.message.trim().length > 0) {
      return err.message;
    }
  }
  return fallback;
}

export const formatApiError = apiErrorMessage;

/**
 * Fetch wrapper that attaches the Bearer token as Authorization: Bearer <jwt> on every call.
 */
export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(input, {
    ...init,
    headers,
  });
}

/**
 * Helper to fetch JSON from the API with auth header, throwing formatted error on failure.
 */
export async function apiRequest<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const res = await apiFetch(input, init);
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(apiErrorMessage(data, `Request failed with status ${res.status}`));
  }

  return data as T;
}
