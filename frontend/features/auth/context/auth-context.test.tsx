import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { AuthGateway } from "@/features/auth/gateways/auth-gateway";
import { AuthProvider, useAuth } from "@/features/auth/context/auth-context";
import type { AuthUser } from "@/features/auth/types/auth";
import { ApiError } from "@/lib/api/client";

const empresa: AuthUser = {
  id: "empresa-teste",
  nome: "Empresa Assinante",
  email: "empresa@atlas.local",
  perfil: "EMPRESA",
  status: "ATIVO",
  permissoes: ["DASHBOARD"],
};

function criarGateway() {
  return {
    login: vi.fn<AuthGateway["login"]>(),
    me: vi.fn<AuthGateway["me"]>(),
    logout: vi.fn<AuthGateway["logout"]>(),
  };
}

function criarWrapper(gateway: AuthGateway) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <AuthProvider gateway={gateway}>{children}</AuthProvider>;
  };
}

describe("AuthProvider", () => {
  it("restaura uma sessão existente", async () => {
    const gateway = criarGateway();

    gateway.me.mockResolvedValue(empresa);

    const { result } = renderHook(() => useAuth(), {
      wrapper: criarWrapper(gateway),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toEqual(empresa);
    expect(result.current.error).toBeNull();
    expect(gateway.me).toHaveBeenCalledOnce();
  });

  it("trata sessão inexistente sem exibir erro", async () => {
    const gateway = criarGateway();

    gateway.me.mockRejectedValue(
      new ApiError(401, "NAO_AUTENTICADO", "Faça login."),
    );

    const { result } = renderHook(() => useAuth(), {
      wrapper: criarWrapper(gateway),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it("informa falha inesperada ao restaurar sessão", async () => {
    const gateway = criarGateway();

    gateway.me.mockRejectedValue(new Error("Falha interna"));

    const { result } = renderHook(() => useAuth(), {
      wrapper: criarWrapper(gateway),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.error).toBe("Não foi possível verificar sua sessão.");
  });

  it("autentica e atualiza o usuário", async () => {
    const gateway = criarGateway();

    gateway.me.mockRejectedValue(
      new ApiError(401, "NAO_AUTENTICADO", "Faça login."),
    );

    gateway.login.mockResolvedValue(empresa);

    const { result } = renderHook(() => useAuth(), {
      wrapper: criarWrapper(gateway),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.login({
        email: "empresa@atlas.local",
        password: "Atlas123!",
      });
    });

    expect(result.current.user).toEqual(empresa);
    expect(result.current.error).toBeNull();
  });

  it("não expõe a mensagem interna em credenciais inválidas", async () => {
    const gateway = criarGateway();

    gateway.me.mockRejectedValue(
      new ApiError(401, "NAO_AUTENTICADO", "Faça login."),
    );

    gateway.login.mockRejectedValue(
      new ApiError(401, "CREDENCIAIS_INVALIDAS", "Mensagem interna da API"),
    );

    const { result } = renderHook(() => useAuth(), {
      wrapper: criarWrapper(gateway),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current
        .login({
          email: "empresa@atlas.local",
          password: "senha-incorreta",
        })
        .catch(() => undefined);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.error).toBe("E-mail ou senha inválidos.");
  });

  it("limpa a sessão mesmo quando o logout falha", async () => {
    const gateway = criarGateway();

    gateway.me.mockResolvedValue(empresa);
    gateway.logout.mockRejectedValue(new Error("API indisponível"));

    const { result } = renderHook(() => useAuth(), {
      wrapper: criarWrapper(gateway),
    });

    await waitFor(() => {
      expect(result.current.user).toEqual(empresa);
    });

    await act(async () => {
      await result.current.logout().catch(() => undefined);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it("limpa o usuário quando qualquer requisição recebe 401", async () => {
    const gateway = criarGateway();

    gateway.me.mockResolvedValue(empresa);

    const { result } = renderHook(() => useAuth(), {
      wrapper: criarWrapper(gateway),
    });

    await waitFor(() => {
      expect(result.current.user).toEqual(empresa);
    });

    act(() => {
      window.dispatchEvent(new Event("atlas:unauthorized"));
    });

    expect(result.current.user).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it("permite recarregar a sessão manualmente", async () => {
    const gateway = criarGateway();

    gateway.me.mockRejectedValueOnce(
      new ApiError(401, "NAO_AUTENTICADO", "Faça login."),
    );

    gateway.me.mockResolvedValueOnce(empresa);

    const { result } = renderHook(() => useAuth(), {
      wrapper: criarWrapper(gateway),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.reload();
    });

    expect(result.current.user).toEqual(empresa);
    expect(gateway.me).toHaveBeenCalledTimes(2);
  });
});
