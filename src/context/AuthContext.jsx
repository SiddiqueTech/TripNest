import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  authenticateAccount,
  authenticateAdmin,
  clearApiToken,
  fetchCurrentAccount,
  getApiToken,
  registerAccount,
  revokeApiSessionSafely,
} from "../services/api";
import { useToast } from "./ToastContext";
import { read, subscribe, write } from "../services/store";
import { useCollection } from "../hooks/useStore";
import * as db from "../services/db";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const toast = useToast();
  const users = useCollection("users");
  const session = useSyncExternalStore(subscribe, () => read("session", null));
  const [backendUser, setBackendUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(
    () => Boolean(getApiToken() && read("session", null)?.backendAuth)
  );

  useEffect(() => {
    if (!session?.backendAuth) {
      clearApiToken();
      db.setBackendUser(null);
      return undefined;
    }

    const token = getApiToken();
    if (!token) {
      write("session", null);
      db.setBackendUser(null);
      return undefined;
    }

    if (backendUser?.id === session.userId) {
      return undefined;
    }

    let active = true;
    fetchCurrentAccount()
      .then((user) => {
        if (active && user.id === session.userId) {
          setBackendUser(user);
          db.setBackendUser(user);
        } else if (active) {
          throw new Error("Account session is no longer valid.");
        }
      })
      .catch(() => {
        if (active) {
          clearApiToken();
          setBackendUser(null);
          db.setBackendUser(null);
          write("session", null);
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, [backendUser?.id, session?.backendAuth, session?.userId]);

  const user = useMemo(
    () => {
      if (session?.backendAuth) {
        return backendUser?.id === session.userId ? backendUser : null;
      }
      return session
        ? users.find((u) => u.id === session.userId && u.accountStatus === "active") || null
        : null;
    },
    [users, session, backendUser]
  );

  const adminLogin = useCallback(async (email, password) => {
    const admin = await authenticateAdmin(email, password);
    setBackendUser(admin);
    db.setBackendUser(admin);
    write("session", { userId: admin.id, backendAuth: true });
    return admin;
  }, []);

  const login = useCallback(async (email, password) => {
    let account;
    try {
      account = await authenticateAccount(email, password);
    } catch (backendError) {
      if (import.meta.env?.DEV !== true) throw backendError;
      try {
        return await db.login(email, password);
      } catch {
        throw backendError;
      }
    }
    setBackendUser(account);
    db.setBackendUser(account);
    write("session", { userId: account.id, backendAuth: true });
    return account;
  }, []);

  const signup = useCallback(async (form) => {
    let account;
    try {
      account = await registerAccount(form);
    } catch (backendError) {
      if (import.meta.env?.DEV !== true || backendError.message !== "Could not reach the TripNest API. Check that the backend is running.") {
        throw backendError;
      }
      return db.signup(form);
    }
    setBackendUser(account);
    db.setBackendUser(account);
    write("session", { userId: account.id, backendAuth: true });
    return account;
  }, []);

  const updateBackendUser = useCallback((account) => {
    setBackendUser((current) => {
      const updated = { ...current, ...account };
      db.setBackendUser(updated);
      return updated;
    });
  }, []);

  const logout = useCallback(async () => {
    const token = getApiToken();
    clearApiToken();
    setBackendUser(null);
    setAuthLoading(false);
    db.setBackendUser(null);
    db.logout();
    if (token) {
      void revokeApiSessionSafely(token, () => {
        toast?.error("Signed out, but the backend session could not be revoked and will expire automatically.");
        console.warn("Backend session revocation failed; the session will expire automatically.");
      });
    }
  }, [toast]);

  const value = useMemo(
    () => ({
      user,
      isAdmin: user?.role === "admin",
      isBackendAdmin: Boolean(session?.backendAuth && backendUser?.id === session.userId && getApiToken()),
      isBackendUser: Boolean(session?.backendAuth && backendUser?.id === session.userId && backendUser?.role === "user" && getApiToken()),
      authLoading,
      login,
      adminLogin,
      signup,
      logout,
      updateBackendUser,
    }),
    [user, authLoading, login, adminLogin, signup, logout, updateBackendUser, session, backendUser]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
