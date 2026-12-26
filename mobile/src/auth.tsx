import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { api } from "./api";
import type { CurrentUser } from "./types";

const TOKEN_KEY = "soberyomsya_token";

async function loadToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

async function saveToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      globalThis.localStorage?.setItem(TOKEN_KEY, token);
    } catch {
      // ignore storage errors on web
    }
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

async function removeToken(): Promise<void> {
  if (Platform.OS === "web") {
    try {
      globalThis.localStorage?.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

interface AuthContextValue {
  token: string | null;
  user: CurrentUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<CurrentUser>;
  signUp: (data: {
    email: string;
    password: string;
    ageConfirmed: boolean;
    termsAccepted: boolean;
  }) => Promise<CurrentUser>;
  signOut: () => Promise<void>;
  setUser: (user: CurrentUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await loadToken();
        if (!stored) return;
        const result = await api.getMe(stored);
        if (active) {
          setToken(stored);
          setUser(result.user);
        }
      } catch {
        await removeToken().catch(() => undefined);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      loading,
      signIn: async (email, password) => {
        const result = await api.login(email, password);
        await saveToken(result.token);
        setToken(result.token);
        setUser(result.user);
        return result.user;
      },
      signUp: async (data) => {
        const result = await api.register(data);
        await saveToken(result.token);
        setToken(result.token);
        setUser(result.user);
        return result.user;
      },
      signOut: async () => {
        if (token) {
          await api.logout(token).catch(() => undefined);
        }
        await removeToken().catch(() => undefined);
        setToken(null);
        setUser(null);
      },
      setUser,
    }),
    [token, user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
