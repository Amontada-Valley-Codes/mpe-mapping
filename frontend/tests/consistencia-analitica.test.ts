import { describe, expect, it } from "vitest";
import {
  filtersFromParams,
  filtersToParams,
  lastFullYear,
} from "@/features/analytics/components/GestorFiltersContext";
import {
  metaOrgaos,
  orgaosSchema,
  type KpisResposta,
} from "@/features/analytics/execucao-contracts";
import {
  missingBlock,
  orgaosBlock,
  originBlocks,
  toCsv,
} from "@/features/analytics/gestor-csv";
import { originKindSchema, originSchema } from "@/features/analytics/gestor-contracts";

// Seção 12 da auditoria: o mesmo número não pode mudar de sentido com o filtro.

describe("Filtros no endereço", () => {
  const p = (q: string) => new URLSearchParams(q);
  it("lê município e período do link", () => {
    expect(filtersFromParams(p("municipio=037&de=2025&ate=2026"))).toEqual({
      municipality: "037",
      startYear: 2025,
      endYear: 2026,
    });
  });
  it("sem período no link, abre no último ano completo (nada de ano fixo)", () => {
    const now = new Date("2027-03-01");
    expect(lastFullYear(now)).toBe(2026);
    expect(filtersFromParams(p(""), "", now)).toMatchObject({ startYear: 2026, endYear: 2026 });
  });
  it("'municipio=' vazio é 'todos'; sem o parâmetro vale o do cadastro", () => {
    expect(filtersFromParams(p("municipio="), "005").municipality).toBe("");
    expect(filtersFromParams(p(""), "005").municipality).toBe("005");
  });
  it("ignora valores inválidos e desinverte o período", () => {
    expect(filtersFromParams(p("municipio=<x>&de=2026&ate=2024"), "005")).toEqual({
      municipality: "005",
      startYear: 2024,
      endYear: 2026,
    });
  });
  it("ida e volta pelo endereço preserva o recorte", () => {
    const f = { municipality: "", startYear: 2025, endYear: 2026 };
    expect(filtersFromParams(filtersToParams(f))).toEqual(f);
  });
});

describe("Órgãos com todos os municípios", () => {
  const rows = orgaosSchema.parse({
    data: [
      { posicao: 1, codigo_municipio: "037", codigo_orgao: "02", orgao: "SECRETARIA DE SAUDE", valor_pago: 100, valor_mpe: 30, share_mpe: 30 },
      { posicao: 2, codigo_municipio: "063", codigo_orgao: "02", orgao: "SECRETARIA DE SAUDE", valor_pago: 200, valor_mpe: null, share_mpe: null },
    ],
  });
  it("guarda o município de cada órgão (o código do órgão se repete)", () => {
    expect(rows.map((r) => `${r.codigo_municipio}:${r.codigo_orgao}`)).toEqual(["037:02", "063:02"]);
  });
  it("a planilha ganha a coluna do município e mantém o 'Sem dado'", () => {
    const names: Record<string, string> = { "037": "Caucaia", "063": "Fortaleza" };
    const block = orgaosBlock(rows, (c) => (c ? names[c] : "?"));
    expect(block.head[0]).toBe("Município");
    expect(block.rows[0][0]).toBe("Fortaleza");
    expect(toCsv("t", [], [block])).toContain('"Sem dado"');
  });
});

describe("Meta de share MPE por órgão", () => {
  const resposta = (meta?: unknown) =>
    ({
      cobertura_cadastral: 99,
      alerta_cobertura: false,
      ressalva: "",
      kpis: [
        {
          id: "KPI-17",
          chave: "orgaos_acima_da_meta",
          nome: "",
          valor: 40,
          unidade: "%",
          formula: "",
          cobertura: 99,
          detalhes: meta === undefined ? undefined : { meta },
        },
      ],
    }) as KpisResposta;
  it("vem do serviço de dados", () => {
    expect(metaOrgaos(resposta(30))).toBe(30);
  });
  it("sem a informação, usa 25%", () => {
    expect(metaOrgaos(resposta())).toBe(25);
    expect(metaOrgaos(undefined)).toBe(25);
  });
});

describe("Planilha da origem", () => {
  const cities = originSchema.parse({
    data: [
      { municipio_empresa: "FORTALEZA", uf_empresa: "CE", valor_pago: 60, percentual_valor: 60 },
      { municipio_empresa: "CAUCAIA", uf_empresa: "CE", valor_pago: 40, percentual_valor: 40 },
    ],
  });
  const kinds = originKindSchema.parse({
    data: [
      { origem: "LOCAL", valor_pago: 40, percentual_valor: 40 },
      { origem: "CEARÁ", valor_pago: 60, percentual_valor: 60 },
    ],
  });
  it("diz de quem é o valor e traz a posição no estado", () => {
    const blocks = originBlocks({
      cities,
      kinds,
      municipality: "Caucaia",
      stateRank: { position: 8, of: 120, share: 1.6 },
    });
    expect(blocks.map((b) => b.title)).toEqual([
      "Valor pago por Caucaia, pelo local do fornecedor",
      "Cidades fornecedoras de Caucaia (% do que Caucaia pagou)",
      "Empresas de Caucaia no ranking do estado (compras de todas as prefeituras)",
    ]);
    expect(blocks[2].rows[0]).toEqual(["8º", 120, 1.6]);
  });
  it("com todos os municípios, o título fala das prefeituras", () => {
    const [first] = originBlocks({ cities: null, kinds });
    expect(first.title).toBe("Valor pago pelas prefeituras, pelo local do fornecedor");
    expect(first.rows[0][0]).toBe("No Ceará");
  });
  it("lista o que faltou em vez de sair incompleta em silêncio", () => {
    expect(missingBlock([])).toBeNull();
    expect(missingBlock(["Cidades fornecedoras"])?.rows[0][0]).toBe("Cidades fornecedoras");
  });
});
