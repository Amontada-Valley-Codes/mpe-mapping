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
import { listarEmpresasAdmin } from "@/features/admin/api/empresas";

const item = (empresaId: string, statusCadastro: string) => ({
  empresaId,
  cnpj: "11222333000181",
  razaoSocial: `Empresa ${empresaId}`,
  nomeFantasia: null,
  statusCadastro,
  municipio: "Fortaleza",
  uf: "CE",
  solicitadoEm: "2026-11-10T12:00:00.000Z",
});
const url = () => new URL(`http://x${String(mocks.http.mock.calls[0][0])}`);

beforeEach(() => vi.clearAllMocks());

describe("Empresas da admin com dados reais", () => {
  it("pede só a página da tela e converte para o formato da tela", async () => {
    mocks.http.mockResolvedValueOnce({
      itens: [item("e1", "APROVADO"), item("e2", "PROCESSANDO"), item("e3", "EM_ANALISE")],
      total: 63,
    });

    const r = await listarEmpresasAdmin({ pagina: 2, limite: 20 });

    expect(mocks.http).toHaveBeenCalledTimes(1);
    expect(url().searchParams.get("pagina")).toBe("2");
    expect(url().searchParams.get("limite")).toBe("20");
    expect(r.total).toBe(63);
    expect(r.itens.map((e) => e.cadastro)).toEqual(["validado", "pendencia", "revisao"]);
    expect(r.itens[0]).toMatchObject({
      nome: "Empresa e1",
      cnpj: "11.222.333/0001-81",
      local: "Fortaleza/CE",
      porte: null,
      assinatura: null,
    });
  });

  it("manda busca e situação para a rota; 'em andamento' vira os 4 status", async () => {
    mocks.http.mockResolvedValueOnce({ itens: [], total: 0 });

    await listarEmpresasAdmin({ pagina: 1, limite: 50, busca: " horizonte ", cadastro: "pendencia" });

    expect(url().searchParams.get("busca")).toBe("horizonte");
    expect(url().searchParams.get("status")).toBe(
      "RASCUNHO,DOCUMENTOS_PENDENTES,PROCESSANDO,CORRECAO_NECESSARIA",
    );
  });

  it("limita o tamanho a 100 e resposta fora do contrato vira erro", async () => {
    mocks.http.mockResolvedValueOnce({ data: [] });
    await expect(listarEmpresasAdmin({ pagina: 1, limite: 5000 })).rejects.toThrow();
    expect(url().searchParams.get("limite")).toBe("100");
  });
});
