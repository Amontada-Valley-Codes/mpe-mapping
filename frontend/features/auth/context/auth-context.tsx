"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  authGateway,
  type AuthGateway,
} from "@/features/auth/gateways/auth-gateway";
import type {
  AuthUser,
  LoginInput,
} from "@/features/auth/types/auth";
import {
  ApiError,
  clearClientSecurityState,
  subscribeToUnauthorized,
} from "@/lib/api/client";

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  login(input: LoginInput): Promise<AuthUser>;
  logout(): Promise<void>;
  reload(): Promise<void>;
};

type AuthProviderProps = {
  children: React.ReactNode;
  gateway?: AuthGateway;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function getSessionError(error: unknown): string | null {
  if (error instanceof ApiError && error.status === 401) {
    return null;
  }

  return "Não foi possível verificar sua sessão.";
}

function getLoginError(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) {
    return "E-mail ou senha inválidos.";
  }

  if (error instanceof ApiError && error.status === 429) {
    return "Muitas tentativas. Aguarde um momento e tente novamente.";
  }

  return "Não foi possível entrar. Tente novamente.";
}

export function AuthProvider({
  children,
  gateway = authGateway,
}: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const currentUser = await gateway.me();

      setUser(currentUser);
    } catch (caught) {
      setUser(null);
      setError(getSessionError(caught));
    } finally {
      setLoading(false);
    }
  }, [gateway]);

  useEffect(() => {
    return subscribeToUnauthorized(() => {
      setUser(null);
      setError(null);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    let active = true;

    gateway
      .me()
      .then((currentUser) => {
        if (!active) {
          return;
        }

        setUser(currentUser);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!active) {
          return;
        }

        setUser(null);
        setError(getSessionError(caught));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [gateway]);

  const login = useCallback(
    async (input: LoginInput): Promise<AuthUser> => {
      setError(null);

      try {
        const authenticatedUser = await gateway.login(input);

        setUser(authenticatedUser);

        return authenticatedUser;
      } catch (caught) {
        setUser(null);
        setError(getLoginError(caught));

        throw caught;
      }
    },
    [gateway],
  );

  const logout = useCallback(async () => {
    try {
      await gateway.logout();
    } finally {
      clearClientSecurityState();
      setUser(null);
      setError(null);
    }
  }, [gateway]);

  const value = useMemo(
    () => ({
      user,
      loading,
      error,
      login,
      logout,
      reload,
    }),
    [user, loading, error, login, logout, reload],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth deve ser usado dentro do AuthProvider.");
  }

  return context;
}