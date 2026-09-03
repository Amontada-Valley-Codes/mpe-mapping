import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RoleGate } from "@/features/auth/components/role-gate";
import type {
  AuthRole,
  AuthStatus,
  AuthUser,
} from "@/features/auth/types/auth";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  authState: {
    user: null as AuthUser | null,
    loading: false,
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mocks.replace,
  }),
}));

vi.mock("@/features/auth/context/auth-context", () => ({
  useAuth: () => mocks.authState,
}));

const ADMIN_ROLES = ["ADMIN"] as const;
const MPE_ROLES = ["MPE"] as const;
const PENDING_STATUSES = ["PENDENTE"] as const;

function criarUsuario(
  perfil: AuthRole,
  status: AuthStatus = "ATIVO",
): AuthUser {
  return {
    id: "usuario-teste",
    nome: "Usuário Teste",
    email: "usuario@atlas.local",
    perfil,
    status,
    permissoes: [],
  };
}

describe("RoleGate", () => {
  beforeEach(() => {
    mocks.replace.mockReset();
    mocks.authState.user = null;
    mocks.authState.loading = false;
  });

  it("exibe o carregamento enquanto verifica a sessão", () => {
    mocks.authState.loading = true;

    render(
      <RoleGate allow={ADMIN_ROLES}>
        <p>Conteúdo protegido</p>
      </RoleGate>,
    );

    expect(screen.getByText("Verificando acesso...")).toBeInTheDocument();

    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("direciona usuário sem sessão para o login", async () => {
    render(
      <RoleGate allow={ADMIN_ROLES}>
        <p>Conteúdo protegido</p>
      </RoleGate>,
    );

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/login");
    });

    expect(screen.queryByText("Conteúdo protegido")).not.toBeInTheDocument();
  });

  it("direciona perfil não autorizado para acesso negado", async () => {
    mocks.authState.user = criarUsuario("GESTOR");

    render(
      <RoleGate allow={ADMIN_ROLES}>
        <p>Conteúdo protegido</p>
      </RoleGate>,
    );

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/acesso-negado");
    });
  });

  it.each(["INATIVO", "BLOQUEADO"] satisfies AuthStatus[])(
    "bloqueia usuário com status %s",
    async (status) => {
      mocks.authState.user = criarUsuario("ADMIN", status);

      render(
        <RoleGate allow={ADMIN_ROLES}>
          <p>Conteúdo protegido</p>
        </RoleGate>,
      );

      await waitFor(() => {
        expect(mocks.replace).toHaveBeenCalledWith("/acesso-negado");
      });
    },
  );

  it("renderiza o conteúdo para perfil ativo autorizado", () => {
    mocks.authState.user = criarUsuario("ADMIN");

    render(
      <RoleGate allow={ADMIN_ROLES}>
        <p>Conteúdo protegido</p>
      </RoleGate>,
    );

    expect(screen.getByText("Conteúdo protegido")).toBeInTheDocument();

    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("permite MPE pendente somente quando configurado", () => {
    mocks.authState.user = criarUsuario("MPE", "PENDENTE");

    render(
      <RoleGate allow={MPE_ROLES} allowStatuses={PENDING_STATUSES}>
        <p>Cadastro permitido</p>
      </RoleGate>,
    );

    expect(screen.getByText("Cadastro permitido")).toBeInTheDocument();

    expect(mocks.replace).not.toHaveBeenCalled();
  });
});
