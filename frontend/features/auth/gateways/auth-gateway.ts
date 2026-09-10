import type {
  AuthUser,
  LoginInput,
  LoginResponse,
} from "@/features/auth/types/auth";
import { ApiError, apiFetch } from "@/lib/api/client";

export interface AuthGateway {
  login(input: LoginInput): Promise<AuthUser>;
  me(): Promise<AuthUser>;
  logout(): Promise<void>;
}

export class HttpAuthGateway implements AuthGateway {
  async login(input: LoginInput): Promise<AuthUser> {
    const response = await apiFetch<LoginResponse>("/auth/login", {
      method: "POST",
      csrf: false,
      body: JSON.stringify(input),
    });

    return response.user;
  }

  async me(): Promise<AuthUser> {
    return apiFetch<AuthUser>("/auth/me");
  }

  async logout(): Promise<void> {
    await apiFetch<void>("/auth/logout", {
      method: "POST",
    });
  }
}

const MOCK_USERS: Record<string, AuthUser> = {
  "admin@atlas.local": {
    id: "admin-local",
    nome: "Administrador Atlas",
    email: "admin@atlas.local",
    perfil: "ADMIN",
    status: "ATIVO",
    permissoes: ["ADMIN"],
  },
  "gestor@atlas.local": {
    id: "gestor-local",
    nome: "Gestor Atlas",
    email: "gestor@atlas.local",
    perfil: "GESTOR",
    status: "ATIVO",
    permissoes: ["DASHBOARD", "EMPRESAS", "MAPA"],
  },
  "mpe@atlas.local": {
    id: "mpe-local",
    nome: "Empresa Demonstração",
    email: "mpe@atlas.local",
    perfil: "MPE",
    status: "ATIVO",
    empresaId: "empresa-local",
    permissoes: ["EMPRESA"],
  },
  "mpe.pendente@atlas.local": {
    id: "mpe-pendente-local",
    nome: "Empresa Pendente",
    email: "mpe.pendente@atlas.local",
    perfil: "MPE",
    status: "PENDENTE",
    permissoes: ["CADASTRO"],
  },
};

export class MockAuthGateway implements AuthGateway {
  private currentUser: AuthUser | null = null;

  async login(input: LoginInput): Promise<AuthUser> {
    if (input.password !== "Atlas123!") {
      throw new ApiError(
        401,
        "CREDENCIAIS_INVALIDAS",
        "E-mail ou senha inválidos.",
      );
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const user = MOCK_USERS[normalizedEmail];

    if (!user) {
      throw new ApiError(
        401,
        "CREDENCIAIS_INVALIDAS",
        "E-mail ou senha inválidos.",
      );
    }

    this.currentUser = user;

    return user;
  }

  async me(): Promise<AuthUser> {
    if (!this.currentUser) {
      throw new ApiError(
        401,
        "NAO_AUTENTICADO",
        "Faça login.",
      );
    }

    return this.currentUser;
  }

  async logout(): Promise<void> {
    this.currentUser = null;
  }
}

const useMockAuth =
  process.env.NEXT_PUBLIC_USE_MOCK_AUTH === "true";

/* if (process.env.NODE_ENV === "production" && useMockAuth) {
  throw new Error(
    "A autenticação simulada não pode ser usada em produção.",
  );
} */

export const authGateway: AuthGateway = useMockAuth
  ? new MockAuthGateway()
  : new HttpAuthGateway();