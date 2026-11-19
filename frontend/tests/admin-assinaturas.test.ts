import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ http: vi.fn() }));
vi.mock("@/shared/lib/http", async (original) => ({
  ...(await original<typeof import("@/shared/lib/http")>()),
  http: mocks.http,
}));
vi.mock("@/features/auth/server/session", () => ({
  requireRole: vi.fn(async () => ({ id: "a1", role: "admin" })),
  getToken: vi.fn(async () => "token"),
}));
vi.mock("@/features/auth/server/csrf", () => ({
  csrfHeaders: vi.fn(async () => ({ "x-csrf-token": "t" })),
}));
import { listarAssinaturasAdmin } from "@/features/admin/api/assinaturas";
import { alterarSituacaoUsuario } from "@/features/admin/api/usuarios";
import { HttpError } from "@/shared/lib/http";

const assinatura = (status: string, extra: Record<string, unknown> = {}) => ({
  id: `as-${status}`,
  planoCodigo: "EMPRESA",
  status,
  precoMensal: "29.90",
  stripeSubscriptionId: "sub_1",
  fimDoPeriodo: "2026-12-12T12:00:00.000Z",
  encerradaEm: null,
  cliente: "Empresa X LTDA",
  ...extra,
});

beforeEach(() => vi.clearAllMocks());

describe("Assinaturas da admin com dados reais", () => {
  it("converte situação, valor e próxima cobrança para o formato da tela", async () => {
    mocks.http.mockResolvedValueOnce({
      data: {
        itens: [
          assinatura("ATIVA"),
          assinatura("PENDENTE", { stripeSubscriptionId: null }),
          assinatura("PAUSADA"),
          assinatura("CANCELADA", { encerradaEm: "2020-01-01T00:00:00.000Z" }),
        ],
        total: 4,
        porStatus: { PENDENTE: 3, ATIVA: 1, PAUSADA: 0, CANCELADA: 0 },
        ativasPorPlano: {
          GESTOR: { quantidade: 1, receitaMensal: 49.9 },
          EMPRESA: { quantidade: 0, receitaMensal: 0 },
        },
      },
    });

    const r = await listarAssinaturasAdmin({ pagina: 1, limite: 20, situacao: "recusado" });
    const lista = r.itens;

    expect(String(mocks.http.mock.calls[0][0])).toContain("status=PAUSADA");
    expect(r.porSituacao).toMatchObject({ todas: 4, pendente: 3, ativa: 1 });
    expect(r.ativasPorPlano.gestor).toEqual({ quantidade: 1, receita: 49.9 });

    expect(lista.map((c) => c.situacao)).toEqual([
      "ativa",
      "pendente",
      "recusado",
      "cancelada",
    ]);
    expect(lista[0]).toMatchObject({
      plano: "empresa",
      valor: 29.9,
      forma: "Cartão (Stripe)",
      prox: "12/12/2026",
    });
    expect(lista[1].forma).toBe("—");
    expect(lista[3].prox).toBe("Encerrada");
  });
});

describe("Desativar usuário pela admin", () => {
  it("devolve a mensagem do backend em vez de lançar", async () => {
    mocks.http.mockRejectedValueOnce(
      new HttpError(409, "Você não pode desativar a própria conta."),
    );
    await expect(alterarSituacaoUsuario("a1", false)).resolves.toEqual({
      ok: false,
      message: "Você não pode desativar a própria conta.",
    });
  });

  it("manda PATCH com o CSRF e recusa id estranho sem chamar a API", async () => {
    mocks.http.mockResolvedValueOnce({ id: "u1", status: "INATIVO" });
    await expect(alterarSituacaoUsuario("u1", false)).resolves.toEqual({ ok: true });
    expect(mocks.http.mock.calls[0][1]).toMatchObject({
      method: "PATCH",
      body: { ativo: false },
    });

    mocks.http.mockClear();
    expect((await alterarSituacaoUsuario("../x", true)).ok).toBe(false);
    expect(mocks.http).not.toHaveBeenCalled();
  });
});
