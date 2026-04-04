"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

interface User {
  id: string;
  email: string;
  name: string;
}

interface AuthContextValue {
  token: string | null;
  user: User | null;
  isReady: boolean;
  isLoggingIn: boolean;
  loginError: string | null;
  login: (passkey: string) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const STORAGE_KEY = "genesis.auth.token";

const AuthContext = createContext<AuthContextValue | null>(null);

// Função para decodificar JWT (sem validação, apenas extração)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function decodeJWT(token: string): any {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    const stored = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (stored) {
      // Check token expiry before restoring - never silently use a stale token
      const payload = decodeJWT(stored);
      const isExpired = !payload || !payload.exp || (payload.exp * 1000 < Date.now());
      if (isExpired) {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        setToken(stored);
        // Extrai informações do usuário do JWT
        if (payload && payload.user_id) {
          setUser({
            id: payload.user_id,
            email: payload.sub || "",
            name: payload.name || payload.sub || "Usuário"
          });
        }
      }
    }
    setIsReady(true);
  }, []);

  const login = useCallback(async (_passkey: string) => {
    setLoginError("Login com passkey foi desabilitado. Use email e senha.");
    throw new Error("Login com passkey foi desabilitado. Use email e senha.");
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await fetch("/api/auth/login-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const data = await res.json();
        const message = data.error || "Email ou senha inválidos";
        setLoginError(message);
        throw new Error(message);
      }
      const data = (await res.json()) as { token?: string };
      if (!data.token) {
        throw new Error("Resposta inválida do servidor");
      }
      localStorage.setItem(STORAGE_KEY, data.token);
      setToken(data.token);

      // Extrai informações do usuário do JWT
      const payload = decodeJWT(data.token);
      if (payload && payload.user_id) {
        setUser({
          id: payload.user_id,
          email: payload.sub || email,
          name: payload.name || payload.sub || 'Usuário'
        });
      }

      setLoginError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível autenticar";
      setLoginError(message);
      throw error;
    } finally {
      setIsLoggingIn(false);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      isReady,
      isLoggingIn,
      loginError,
      login,
      loginWithEmail,
      logout,
    }),
    [token, user, isReady, isLoggingIn, loginError, login, loginWithEmail, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth precisa estar dentro de AuthProvider");
  }
  return context;
}
