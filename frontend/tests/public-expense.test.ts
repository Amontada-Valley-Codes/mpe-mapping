import { beforeEach, it, expect, vi } from "vitest";
const mocks = vi.hoisted(() => ({ http: vi.fn(), session: vi.fn() }));
vi.mock("@/shared/lib/http", () => ({ http: mocks.http }));
vi.mock("@/features/auth/server/session", () => ({
  getSession: mocks.session,
}));
import { getPublicAnnualExpense } from "@/features/analytics/api/public";
beforeEach(() => vi.clearAllMocks());
it("consulta o endpoint anual existente com município e ano e preserva o valor recebido", async () => {
  mocks.http.mockResolvedValue({
    data: [
      {
        ano: 2025,
        valor_total: 307481122.90999997,
        quantidade_itens: 997,
        quantidade_licitacoes: 106,
        percentual_financeiro: 100,
      },
    ],
  });
  expect(
    await getPublicAnnualExpense({
      municipality: "013",
      startYear: 2025,
      endYear: 2025,
    }),
  ).toEqual({ ok: true, data: 307481122.90999997 });
  expect(mocks.http).toHaveBeenCalledWith(
    "/dashboard/analise/anual?municipio_codigo=013&ano_inicio=2025&ano_fim=2025",
  );
});
it("não totaliza vários anos para criar um KPI", async () => {
  expect(
    await getPublicAnnualExpense({
      municipality: "013",
      startYear: 2024,
      endYear: 2025,
    }),
  ).toEqual({ ok: true, data: null });
  expect(mocks.http).not.toHaveBeenCalled();
});
it("trata resposta vazia como ausência e falha de comunicação como erro", async () => {
  mocks.http.mockResolvedValue({ data: [] });
  expect(
    await getPublicAnnualExpense({
      municipality: "013",
      startYear: 2025,
      endYear: 2025,
    }),
  ).toEqual({ ok: true, data: null });
  mocks.http.mockRejectedValue(new Error("timeout"));
  expect(
    await getPublicAnnualExpense({
      municipality: "013",
      startYear: 2025,
      endYear: 2025,
    }),
  ).toMatchObject({ ok: false });
});
