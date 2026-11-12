import { describe, expect, it } from "vitest";
import { fromPncp } from "@/features/oportunidades/pncp";
import { deadline, FAIXAS } from "@/features/oportunidades/format";

const base = {
  numero_controle_pncp: "07733256000157-1-000098/2026",
  objeto: "Aquisição de notebooks",
  informacao_complementar: null,
  modalidade_nome: "Pregão - Eletrônico",
  valor_estimado: 1500.5,
  data_publicacao: "2026-10-30T16:01:03.000",
  data_encerramento_proposta: "2026-11-20T09:00:00.000",
  orgao_nome: "MUNICIPIO DE SOLONOPOLE",
  municipio_nome: "Solonópole",
  uf: "CE",
  link_processo: "https://pncp.gov.br/app/editais/07597347000102/2025/80",
};

describe("Licitação do PNCP como oportunidade", () => {
  it("converte os campos e usa o encerramento das propostas como prazo", () => {
    const o = fromPncp(base)!;
    expect(o.id).toBe("07733256000157-1-000098/2026");
    expect(o.city).toBe("Solonópole");
    expect(o.value).toBe(1500.5);
    expect(o.published).toBe("2026-10-30");
    expect(o.opening).toBe("2026-11-20");
    expect(o.description).toBe("");
    expect(o.source).toBe("PNCP");
    expect(o.sourceUrl).toBe("https://pncp.gov.br/app/editais/07733256000157/2026/98");
  });

  it("monta os dados da contratação, com hora do prazo, e marca a suspensa", () => {
    const o = fromPncp({
      ...base,
      orgao_cnpj: "07733256000157",
      unidade_nome: "Secretaria de Saúde",
      processo: "027/2026",
      numero_compra: "41",
      ano_compra: 2026,
      srp: true,
      valor_homologado: null,
      situacao_nome: "Suspensa",
    })!;
    expect(o.closingTime).toBe("09:00");
    expect(o.suspended).toBe(true);
    // Grupos por assunto, na ordem da tela; campo sem valor fica de fora.
    expect(o.facts).toEqual([
      { title: "Prazo para propostas", rows: [["Encerramento", "20/11/2026 às 09:00"]] },
      {
        title: "Quem compra",
        rows: [
          ["Órgão", "MUNICIPIO DE SOLONOPOLE"],
          ["CNPJ do órgão", "07.733.256/0001-57"],
          ["Unidade compradora", "Secretaria de Saúde"],
        ],
      },
      {
        title: "Como é a disputa",
        rows: [
          [
            "Tipo de compra",
            "Por demanda: o órgão pede aos poucos, conforme precisar, e não é obrigado a comprar tudo",
          ],
        ],
      },
      {
        title: "Identificação no PNCP",
        rows: [
          ["Processo", "027/2026"],
          ["Número da compra", "41/2026"],
          ["Situação", "Suspensa"],
        ],
      },
    ]);
    expect(fromPncp(base)!.suspended).toBe(false);
  });

  it("descarta licitação sem prazo de proposta e item fora do formato", () => {
    expect(fromPncp({ ...base, data_encerramento_proposta: null })).toBeNull();
    expect(fromPncp({ ...base, data_publicacao: "ontem" })).toBeNull();
    expect(fromPncp("lixo")).toBeNull();
  });

  it("monta o link da licitação no PNCP pelo número de controle, mesmo sem link do órgão", () => {
    expect(fromPncp({ ...base, link_processo: null })!.sourceUrl).toBe(
      "https://pncp.gov.br/app/editais/07733256000157/2026/98",
    );
  });

  it("sem número no formato, usa o link do órgão, mas só se for https", () => {
    const fora = { ...base, numero_controle_pncp: "sem-formato" };
    expect(fromPncp(fora)!.sourceUrl).toBe(base.link_processo);
    expect(
      fromPncp({ ...fora, link_processo: "javascript:alert(1)" })!.sourceUrl,
    ).toBeUndefined();
  });
});

describe("Faixas de valor estimado", () => {
  const faixa = (v: number) => FAIXAS.filter((f) => f.has(v)).map((f) => f.value);
  it("cada valor cai numa faixa só, e valor não informado em nenhuma", () => {
    expect(faixa(0)).toEqual([]);
    expect(faixa(80_000)).toEqual(["ate-80-mil"]);
    expect(faixa(80_000.01)).toEqual(["ate-1-mi"]);
    expect(faixa(1_000_000)).toEqual(["ate-1-mi"]);
    expect(faixa(1_000_001)).toEqual(["acima-1-mi"]);
  });
});

describe("Prazo com hora", () => {
  const o = fromPncp(base)!; // propostas até 20/11/2026 às 09:00
  it("no último dia, fecha na hora informada e não à meia-noite", () => {
    expect(deadline(o, new Date(2026, 10, 20, 8, 59)).closed).toBe(false);
    const depois = deadline(o, new Date(2026, 10, 20, 9, 0));
    expect(depois.closed).toBe(true);
    expect(depois.text).toBe("Encerrada hoje às 09:00");
  });
});

describe("Valor homologado", () => {
  it("vem quando a fonte informa e some quando é nulo ou zero", () => {
    expect(fromPncp({ ...base, valor_homologado: 1200.5 })!.awardedValue).toBe(1200.5);
    expect(fromPncp({ ...base, valor_homologado: null })!.awardedValue).toBeUndefined();
    expect(fromPncp({ ...base, valor_homologado: 0 })!.awardedValue).toBeUndefined();
  });
});
