import type { NatureRecord } from "./gestor-contracts";

/**
 * Os 7 elementos de despesa ligados a compras. O "Gasto com compras" do Atlas
 * soma só estes; o que a API devolve fora deles (como "OUTRA") fica de fora.
 */
export const SETE_ELEMENTOS = [
  { codigo: "39", nome: "Outros serviços de terceiros – pessoa jurídica" },
  { codigo: "30", nome: "Material de consumo" },
  { codigo: "51", nome: "Obras e instalações" },
  { codigo: "52", nome: "Equipamentos e material permanente" },
  { codigo: "35", nome: "Serviços de consultoria" },
  {
    codigo: "32",
    nome: "Material, bem ou serviço para distribuição gratuita",
  },
  { codigo: "40", nome: "Serviços de tecnologia da informação e comunicação" },
] as const;

export type CodigoElemento = (typeof SETE_ELEMENTOS)[number]["codigo"];

/** Nota de escopo, versão curta: logo abaixo dos números. */
export const NOTA_CURTA =
  "O que a prefeitura empenhou para comprar bens, serviços e obras. Salários, dívidas e repasses ficam de fora.";

/** Nota de escopo, versão longa: no "?" e no rodapé dos relatórios. */
export const NOTA_LONGA = `* Gasto com compras: só as despesas empenhadas pelo município nos 7 elementos de despesa ligados a compras (${SETE_ELEMENTOS.map((e) => e.codigo).join(", ")}). Não é a despesa total do município: salários, dívidas e repasses ficam de fora. Metodologia: /metodologia.`;

export type ElementoDespesa = {
  codigo: CodigoElemento;
  nome: string;
  valor: number;
  /** Parte do total dos 7 elementos, de 0 a 100. */
  percentual: number;
  licitacoes: number;
};

export const codigoDe = (row: NatureRecord) =>
  row.codigo_natureza == null
    ? null
    : String(row.codigo_natureza).trim().padStart(2, "0");

export function isElemento(codigo: string | null): codigo is CodigoElemento {
  return SETE_ELEMENTOS.some((e) => e.codigo === codigo);
}

/**
 * Sempre os 7 elementos, do maior para o menor. Elemento sem empenho entra com
 * R$ 0 e 0%, para ficar visível que existem 7 e só alguns foram usados.
 */
export function seteElementos(rows: NatureRecord[]): ElementoDespesa[] {
  const somas = new Map<CodigoElemento, { valor: number; licitacoes: number }>();
  for (const row of rows) {
    const codigo = codigoDe(row);
    if (!isElemento(codigo)) continue;
    const atual = somas.get(codigo) ?? { valor: 0, licitacoes: 0 };
    atual.valor += row.valor_total ?? 0;
    atual.licitacoes += row.quantidade_licitacoes ?? 0;
    somas.set(codigo, atual);
  }
  const total = [...somas.values()].reduce((s, v) => s + v.valor, 0);
  return SETE_ELEMENTOS.map((e) => {
    const soma = somas.get(e.codigo) ?? { valor: 0, licitacoes: 0 };
    return {
      codigo: e.codigo,
      nome: e.nome,
      valor: soma.valor,
      licitacoes: soma.licitacoes,
      percentual: total > 0 ? (soma.valor / total) * 100 : 0,
    };
  }).sort((a, b) => b.valor - a.valor);
}

/** Valor e licitações somando só os 7 elementos. */
export function totalSeteElementos(rows: NatureRecord[]) {
  const elementos = seteElementos(rows);
  return {
    valor: elementos.reduce((s, e) => s + e.valor, 0),
    licitacoes: elementos.reduce((s, e) => s + e.licitacoes, 0),
  };
}

export function nomeElemento(codigo: string) {
  return (
    SETE_ELEMENTOS.find((e) => e.codigo === codigo.padStart(2, "0"))?.nome ??
    null
  );
}

export type PontoElemento = {
  ano: number;
  valor: number;
  licitacoes: number;
  /** % do gasto com compras (7 elementos) daquele ano. */
  percentual: number;
};

/** Um elemento ano a ano, a partir da natureza de cada ano. */
export function serieDoElemento(
  porAno: { ano: number; rows: NatureRecord[] }[],
  codigo: CodigoElemento,
): PontoElemento[] {
  return porAno
    .map(({ ano, rows }) => {
      const e = seteElementos(rows).find((x) => x.codigo === codigo)!;
      return {
        ano,
        valor: e.valor,
        licitacoes: e.licitacoes,
        percentual: e.percentual,
      };
    })
    .sort((a, b) => a.ano - b.ano);
}
