import { describe, expect, it } from "vitest";
import {
  KPI_NOME,
  kpiAjuda,
  KPIS_EM_DESTAQUE,
  KPIS_EXECUCAO,
} from "@/features/analytics/execucao-contracts";

describe("Nomes e explicações dos indicadores", () => {
  it("nenhum cartão mostra a palavra share", () => {
    for (const nome of Object.values(KPI_NOME))
      expect(nome.toLowerCase()).not.toContain("share");
    for (const chave of [...KPIS_EM_DESTAQUE, ...KPIS_EXECUCAO])
      expect(KPI_NOME[chave]).toBeTruthy();
  });

  it("explica o percentual em reais de cada R$ 100", () => {
    const k = { valor: 49.2, unidade: "%", formula: "f" };
    expect(kpiAjuda("share_financeiro_mpe", k)).toMatch(
      /^De cada R\$ 100 pagos, R\$\s49,20 foram para micro e pequenas empresas\.$/,
    );
    expect(kpiAjuda("share_fornecedores_mpe", { ...k, valor: 74 })).toBe(
      "De cada 100 empresas que receberam, 74 são micro ou pequenas.",
    );
  });

  it("sem valor, volta ao texto fixo", () => {
    const k = { valor: null, unidade: "%", formula: "f" };
    expect(kpiAjuda("share_financeiro_mpe", k)).toContain("Parte do valor pago");
    expect(kpiAjuda("chave_nova", k)).toBe("f");
  });
});
