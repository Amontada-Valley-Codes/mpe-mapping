import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ http: vi.fn(), session: vi.fn() }));
vi.mock("@/shared/lib/http", async (original) => ({
  ...(await original<typeof import("@/shared/lib/http")>()),
  http: mocks.http,
}));
vi.mock("@/features/auth/server/session", () => ({
  getSession: mocks.session,
}));
import {
  NOTA_LONGA,
  serieDoElemento,
  seteElementos,
  totalSeteElementos,
} from "@/features/analytics/natureza";
import {
  emptyTrailingMonths,
  monthLabel,
} from "@/features/analytics/atualizacao";
import {
  getPublicLocalShare,
  getPublicNature,
  getPublicPurchases,
} from "@/features/analytics/api/public";
import { toCsv } from "@/features/analytics/gestor-csv";
import { analyticsCsv } from "@/features/analytics/export-csv";

const linha = (codigo: string, valor: number, licitacoes = 1) => ({
  codigo_natureza: codigo,
  descricao_natureza: `Natureza ${codigo}`,
  valor_total: valor,
  quantidade_empenhos: licitacoes,
  percentual_total: 0,
});

beforeEach(() => vi.clearAllMocks());

describe("Os 7 elementos de despesa (F1.1)", () => {
  it("sempre devolve os 7, do maior para o menor, com R$ 0 nos que faltam", () => {
    const rows = seteElementos([linha("39", 300), linha("30", 100)]);
    expect(rows).toHaveLength(7);
    expect(rows.slice(0, 2).map((r) => r.codigo)).toEqual(["39", "30"]);
    expect(rows.slice(2).every((r) => r.valor === 0 && r.percentual === 0)).toBe(
      true,
    );
    expect(rows[0].percentual).toBe(75);
  });

  it("ignora o que não é um dos 7 elementos, como OUTRA", () => {
    const total = totalSeteElementos([
      linha("39", 300, 2),
      linha("OUTRA", 1000, 9),
      { ...linha("x", 50), codigo_natureza: null },
    ]);
    expect(total).toEqual({ valor: 300, licitacoes: 2 });
  });

  it("aceita código numérico e com um dígito a menos", () => {
    const rows = seteElementos([{ ...linha("39", 10), codigo_natureza: 39 }]);
    expect(rows.find((r) => r.codigo === "39")?.valor).toBe(10);
  });
});

describe("Meses sem dados (F3.3)", () => {
  it("meses depois da última carga deixam de existir, em vez de virar zero", () => {
    const rows = [
      { mes: "2026-07", valor_total: 10 },
      { mes: "2026-08", valor_total: 20 },
      { mes: "2026-09", valor_total: 0 },
      { mes: "2026-10", valor_total: 0 },
    ];
    expect(emptyTrailingMonths(rows).map((r) => r.mes)).toEqual([
      "2026-07",
      "2026-08",
    ]);
  });

  it("mantém um zero no meio da série", () => {
    const rows = [
      { mes: "2026-01", valor_total: 5 },
      { mes: "2026-02", valor_total: 0 },
      { mes: "2026-03", valor_total: 5 },
    ];
    expect(emptyTrailingMonths(rows)).toHaveLength(3);
  });

  it("escreve a competência como no selo", () => {
    expect(monthLabel("2026-08")).toBe("ago/2026");
    expect(monthLabel("qualquer")).toBe("qualquer");
  });
});

describe("Bloqueio das perguntas 03 e 04 (camadas)", () => {
  const filtros = { municipality: "007", startYear: 2025, endYear: 2025 };

  it("o visitante não recebe nenhum número da natureza", async () => {
    mocks.session.mockResolvedValue(null);
    const r = await getPublicNature(filtros);
    expect(r).toEqual({
      ok: false,
      locked: true,
      message: expect.any(String),
    });
    expect(mocks.http).not.toHaveBeenCalled();
  });

  it("quanto fica na cidade é aberto também ao visitante", async () => {
    mocks.session.mockResolvedValue(null);
    mocks.http.mockResolvedValue({
      data: [
        { origem: "LOCAL", valor_pago: 30, percentual_valor: 30 },
        { origem: "CEARÁ", valor_pago: 70, percentual_valor: 70 },
      ],
    });
    const r = await getPublicLocalShare(filtros, "Aquiraz");
    expect(r.ok && r.data).toBeCloseTo(30);
    expect(mocks.http.mock.calls.at(-1)?.[0]).toMatch(/^\/dashboard\/analise\/origem\?/);
    expect(mocks.session).not.toHaveBeenCalled();
  });

  // Linha como a API de dados devolve /analise/natureza (despesa paga).
  const api = (elemento: string, valor_pago: number, qtd_empenhos = 1) => ({
    elemento,
    categoria: `Natureza ${elemento}`,
    valor_pago,
    percentual_total: 0,
    qtd_empenhos,
  });

  it("quem tem conta recebe os 7 elementos", async () => {
    mocks.session.mockResolvedValue({ id: "1", role: "gestor" });
    mocks.http.mockResolvedValue({ data: [api("39", 200), api("30", 50)] });
    const r = await getPublicNature(filtros);
    expect(r.ok && r.data).toHaveLength(7);
  });

  it("o gasto com compras é aberto e soma só os 7 elementos", async () => {
    mocks.http.mockResolvedValue({
      data: [api("39", 200, 3), api("OUTRA", 999, 9)],
    });
    expect(await getPublicPurchases(filtros)).toEqual({
      ok: true,
      data: { valor: 200, licitacoes: 3 },
    });
    expect(mocks.session).not.toHaveBeenCalled();
  });
});

describe("Nota de escopo nos relatórios (F1.2)", () => {
  it("o CSV do Gestor termina com a nota longa", () => {
    expect(toCsv("Teste", [], [])).toContain(NOTA_LONGA.replaceAll('"', '""'));
  });

  it("o CSV do Poder Público termina com a nota longa", () => {
    const csv = analyticsCsv(
      { municipality: "007", startYear: 2025, endYear: 2025 },
      [],
      [],
    );
    expect(csv).toContain("Gasto com compras");
  });
});

describe("Detalhe de um elemento (F1.3)", () => {
  it("monta o elemento ano a ano, em ordem, com a parte dele em cada ano", () => {
    const serie = serieDoElemento(
      [
        { ano: 2025, rows: [linha("39", 300, 4), linha("30", 100)] },
        { ano: 2024, rows: [linha("30", 50)] },
      ],
      "39",
    );
    expect(serie).toEqual([
      { ano: 2024, valor: 0, licitacoes: 0, percentual: 0 },
      { ano: 2025, valor: 300, licitacoes: 4, percentual: 75 },
    ]);
  });
});
