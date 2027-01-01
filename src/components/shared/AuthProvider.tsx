"use client";
import { Suspense, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Profile } from "@/types";
import { apiFetch, clearSession, getStoredRefresh, getStoredToken, getStoredUser, storeSession } from "@/lib/api/client";

type AuthState = {
  user: Profile | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
};

const AuthCtx = createContext<AuthState | null>(null);

export function useAuth() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}

function AuthRedirect({ user, loading }: { user: Profile | null; loading: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    const isAuthPage = pathname === "/login";
    const isPublicPage = isAuthPage || pathname === "/api-docs";
    if (!user && !isPublicPage) router.replace("/login");
    if (user && isAuthPage) router.replace("/dashboard");
  }, [user, loading, pathname, router]);
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(() =>
    typeof window === "undefined" ? null : getStoredUser<Profile>(),
  );
  const [token, setToken] = useState<string | null>(() =>
    typeof window === "undefined" ? null : getStoredToken(),
  );
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshMe = useCallback(async () => {
    const t = getStoredToken();
    if (!t) { setUser(null); setToken(null); setLoading(false); return; }
    try {
      const me = await apiFetch<Profile>("/api/v1/auth/me");
      setUser(me);
      const currentToken = getStoredToken() || t;
      setToken(currentToken);
      storeSession(currentToken, getStoredRefresh() || "", me);
    } catch {
      clearSession();
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refreshMe);
  }, [refreshMe]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json?.error?.message || "Invalid email or password.");
    }
    const data = json.data;
    storeSession(data.access_token, data.refresh_token, data.user);
    setToken(data.access_token);
    setUser(data.user);
    router.push("/dashboard");
  }, [router]);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    setToken(null);
    router.push("/login");
  }, [router]);

  const value = useMemo(() => ({ user, token, loading, login, logout, refreshMe }), [user, token, loading, login, logout, refreshMe]);
  return (
    <AuthCtx.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <AuthRedirect user={user} loading={loading} />
      </Suspense>
    </AuthCtx.Provider>
  );
}
