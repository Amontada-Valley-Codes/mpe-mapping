import { describe, expect, it } from "vitest";
import {
  alertasSchema,
  concentracaoSchema,
  execucaoSchema,
  faixasSchema,
  funcaoSchema,
  novosSchema,
} from "@/features/analytics/mais-contracts";

// Linhas copiadas das respostas reais da API de dados (2026, todos os municípios).
describe("Análises novas do Gestor", () => {
  it("lê execução, concentração e faixas como vêm do backend ({ data: [...] })", () => {
    expect(
      execucaoSchema.parse({
        data: [{ grupo: "ME", qtd_empenhos: 72963, valor_empenhado: 2061799497.25, valor_pago: 1468356328.05, taxa_execucao: 71.2172221406 }],
      })[0],
    ).toMatchObject({ grupo: "ME", taxa_execucao: 71.2172221406 });

    expect(
      concentracaoSchema.parse({
        data: [{ grupo: "GERAL", qtd_fornecedores: 10788, valor_pago: 4755087562.5, hhi: 33.6, cnpjs_para_80_percentual: 1026, percentual_top10: 12.68 }],
      })[0].cnpjs_para_80_percentual,
    ).toBe(1026);

    expect(
      faixasSchema.parse({
        data: [{ faixa: "Até R$ 10 mil", porte: "EPP", qtd_empenhos: 15405, valor_empenhado: 51429926.71, valor_pago: 47668425.51, ate_80_mil: true }],
      })[0],
    ).toMatchObject({ faixa: "Até R$ 10 mil", porte: "EPP", ate_80_mil: true });
  });

  it("campos ausentes viram null, sem quebrar a tela", () => {
    expect(funcaoSchema.parse({ data: [{ funcao: "Saúde" }] })[0]).toEqual({
      funcao: "Saúde",
      valor_pago: null,
      valor_mpe: null,
      share_mpe: null,
    });
    expect(novosSchema.parse({ data: [{ ano: 2026, porte: "ME" }] })[0].taxa_retencao).toBeNull();
    expect(
      alertasSchema.parse({ data: [{ tipo: "empresa_aberta_apos_empenho", cnpj: "37943629000185" }] })[0].razao_social,
    ).toBeNull();
  });
});
