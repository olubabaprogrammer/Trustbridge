"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getSession, logout as logoutRequest, SESSION_TIMEOUT_MS } from "@/api/auth";
import type { User } from "@/types";

type CurrentUserStatus = "loading" | "ready" | "error";

type CurrentUserContextValue = {
  user: User | null;
  status: CurrentUserStatus;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

type CurrentUserProviderProps = {
  children: ReactNode;
  timeoutMs?: number;
};

const CurrentUserContext = createContext<CurrentUserContextValue | null>(null);

// MOVE TO BACKEND (replace with real auth in Block 10): the client mirrors the
// demo session cookie. Real auth must re-check the session on every request.
export function CurrentUserProvider({
  children,
  timeoutMs = SESSION_TIMEOUT_MS,
}: CurrentUserProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<CurrentUserStatus>("loading");

  const loadSession = useCallback(
    () => getSession({ timeoutMs }),
    [timeoutMs],
  );

  const refresh = useCallback(async () => {
    setStatus("loading");

    try {
      const nextUser = await loadSession();
      setUser(nextUser);
      setStatus("ready");
    } catch {
      setUser(null);
      setStatus("error");
    }
  }, [loadSession]);

  useEffect(() => {
    let cancelled = false;

    loadSession()
      .then((nextUser) => {
        if (cancelled) {
          return;
        }

        setUser(nextUser);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) {
          return;
        }

        setUser(null);
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [loadSession]);

  const logout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
    setStatus("ready");
  }, []);

  const value = useMemo(
    () => ({ user, status, refresh, logout }),
    [user, status, refresh, logout],
  );

  return (
    <CurrentUserContext.Provider value={value}>
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser(): CurrentUserContextValue {
  const context = useContext(CurrentUserContext);

  if (!context) {
    throw new Error("useCurrentUser must be used inside CurrentUserProvider.");
  }

  return context;
}

export function useOptionalCurrentUser(): CurrentUserContextValue | null {
  return useContext(CurrentUserContext);
}
