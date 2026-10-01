import { beforeEach, describe, expect, it, vi } from "vitest";

let apiClient: typeof import("@/lib/api/client");
let fetchMock: ReturnType<typeof vi.fn>;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
    },
  });
}

function requestOptions(callIndex: number): RequestInit {
  return fetchMock.mock.calls[callIndex][1] as RequestInit;
}

describe("apiFetch", () => {
  beforeEach(async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.atlas.test/");

    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    apiClient = await import("@/lib/api/client");
  });

  it("envia cookies nas requisições", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        data: {
          autenticado: true,
        },
      }),
    );

    await expect(apiClient.apiFetch("/auth/me")).resolves.toEqual({
      autenticado: true,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.atlas.test/auth/me",
      expect.objectContaining({
        method: "GET",
        credentials: "include",
        cache: "no-store",
      }),
    );

    const headers = new Headers(requestOptions(0).headers);

    expect(headers.get("accept")).toBe("application/json");
  });

  it("obtém e envia CSRF em operações de alteração", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            token: "csrf-teste",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            salvo: true,
          },
        }),
      );

    await expect(
      apiClient.apiFetch("/recurso", {
        method: "POST",
        body: JSON.stringify({
          nome: "Atlas",
        }),
      }),
    ).resolves.toEqual({
      salvo: true,
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://api.atlas.test/auth/csrf",
      expect.objectContaining({
        method: "GET",
        credentials: "include",
      }),
    );

    const mutationHeaders = new Headers(requestOptions(1).headers);

    expect(mutationHeaders.get("x-csrf-token")).toBe("csrf-teste");

    expect(mutationHeaders.get("content-type")).toBe("application/json");
  });

  it("reutiliza o token CSRF enquanto ele for válido", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            token: "csrf-cache",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            primeira: true,
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            segunda: true,
          },
        }),
      );

    await apiClient.apiFetch("/primeira", {
      method: "POST",
    });

    await apiClient.apiFetch("/segunda", {
      method: "POST",
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);

    const csrfRequests = fetchMock.mock.calls.filter(
      ([url]) => url === "http://api.atlas.test/auth/csrf",
    );

    expect(csrfRequests).toHaveLength(1);
  });

  it("não exige CSRF no endpoint de login", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        data: {
          user: {
            id: "empresa-teste",
          },
        },
      }),
    );

    await apiClient.apiFetch("/auth/login", {
      method: "POST",
      csrf: false,
      body: JSON.stringify({
        email: "empresa@atlas.local",
        password: "Atlas123!",
      }),
    });

    expect(fetchMock).toHaveBeenCalledOnce();

    const headers = new Headers(requestOptions(0).headers);

    expect(headers.has("x-csrf-token")).toBe(false);
  });

  it("trata resposta 204 sem tentar ler JSON", async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 204,
      }),
    );

    await expect(
      apiClient.apiFetch("/auth/logout", {
        method: "POST",
        csrf: false,
      }),
    ).resolves.toBeUndefined();
  });

  it("converte a resposta de erro para ApiError", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: "ACESSO_NEGADO",
            message: "Operação não permitida.",
            requestId: "request-123",
          },
        },
        403,
      ),
    );

    await expect(apiClient.apiFetch("/restrito")).rejects.toMatchObject({
      status: 403,
      code: "ACESSO_NEGADO",
      message: "Operação não permitida.",
      requestId: "request-123",
    });
  });

  it("limpa o CSRF e notifica a sessão ao receber 401", async () => {
    const listener = vi.fn();
    const unsubscribe = apiClient.subscribeToUnauthorized(listener);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: {
          token: "csrf-antigo",
        },
      }),
    );

    await apiClient.getCsrfToken();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: {
            code: "SESSAO_EXPIRADA",
            message: "Sessão expirada.",
          },
        },
        401,
      ),
    );

    await expect(apiClient.apiFetch("/restrito")).rejects.toMatchObject({
      status: 401,
      code: "SESSAO_EXPIRADA",
    });

    expect(listener).toHaveBeenCalledOnce();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: {
          token: "csrf-novo",
        },
      }),
    );

    await expect(apiClient.getCsrfToken()).resolves.toBe("csrf-novo");

    expect(fetchMock).toHaveBeenCalledTimes(3);

    unsubscribe();
  });
});
