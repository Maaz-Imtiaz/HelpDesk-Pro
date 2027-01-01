"use client";

import type { ApiErrorBody, ApiResponse } from "@/types";

const TOKEN_KEY = "helpdesk_pro_token";
const REFRESH_KEY = "helpdesk_pro_refresh";
const USER_KEY = "helpdesk_pro_user";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}
export function getStoredRefresh(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
}
export function getStoredUser<T>(): T | null {
  if (typeof window === "undefined") return null;
  const v = localStorage.getItem(USER_KEY);
  if (!v) return null;
  try { return JSON.parse(v) as T; } catch { return null; }
}
export function storeSession(token: string, refresh: string, user: unknown) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(REFRESH_KEY, refresh);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

export class ClientApiError extends Error {
  status: number;
  code: string;
  details?: unknown[];
  constructor(status: number, code: string, message: string, details?: unknown[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function handleUnauthorized() {
  clearSession();
  if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    window.location.replace("/login");
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  const refresh = getStoredRefresh();
  if (!refresh || typeof window === "undefined") return false;
  refreshPromise = (async () => {
    try {
      const res = await fetch("/api/v1/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
        cache: "no-store",
      });
      if (!res.ok) return false;
      const json = (await res.json()) as ApiResponse<{ access_token: string; refresh_token: string; user: unknown }>;
      if (!json?.success || !json.data?.access_token || !json.data?.refresh_token) return false;
      storeSession(json.data.access_token, json.data.refresh_token, json.data.user);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

function buildHeaders(options: RequestInit): Headers {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) headers.set("Content-Type", "application/json");
  const token = getStoredToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

function errorFromBody(status: number, json: unknown): ClientApiError {
  const err = json as ApiErrorBody | null;
  return new ClientApiError(
    status,
    err?.error?.code || "ERROR",
    err?.error?.message || `Request failed (${status})`,
    err?.error?.details,
  );
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const send = async () => {
    const res = await fetch(path, { ...options, headers: buildHeaders(options), cache: "no-store" });
    const text = await res.text();
    let json: unknown = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* non-json response */ }
    return { res, text, json };
  };

  let { res, text, json } = await send();
  if (res.status === 401) {
    if (await tryRefreshSession()) {
      ({ res, text, json } = await send());
    } else {
      handleUnauthorized();
    }
  }
  if (!res.ok) throw errorFromBody(res.status, json);

  if (json === null) return text as unknown as T;
  const data = json as ApiResponse<T>;
  if ("success" in data && data.success) return data.data;
  return json as T;
}

export async function apiFetchMeta<T>(path: string, options: RequestInit = {}): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const send = async () => {
    const res = await fetch(path, { ...options, headers: buildHeaders(options), cache: "no-store" });
    const json = await res.json().catch(() => null);
    return { res, json };
  };

  let { res, json } = await send();
  if (res.status === 401) {
    if (await tryRefreshSession()) {
      ({ res, json } = await send());
    } else {
      handleUnauthorized();
    }
  }
  if (!res.ok) throw errorFromBody(res.status, json);

  const payload = json as { data: T; meta?: Record<string, unknown> };
  return { data: payload.data, meta: payload.meta };
}

export async function apiFetchRaw(path: string, options: RequestInit = {}): Promise<Response> {
  const send = async () => fetch(path, { ...options, headers: buildHeaders(options) });

  let res = await send();
  if (res.status === 401) {
    if (await tryRefreshSession()) {
      res = await send();
    } else {
      handleUnauthorized();
    }
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { const j = (await res.json()) as ApiErrorBody; msg = j?.error?.message || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return res;
}
