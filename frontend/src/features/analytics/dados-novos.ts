// A API de dados passou a medir a despesa PAGA (vw_fato_despesa) e mudou as
// colunas: valor_pago, porte, ano_mes, share_mpe... As telas foram feitas no
// formato antigo (valor_total, tipo_empresa, mes...). Estas funções traduzem
// cada linha nova para o formato que as telas já usam; linhas no formato
// antigo passam sem mudança. O backend devolve sempre { data: [...] }.

type Linha = Record<string, unknown>;

const numero = (v: unknown, padrao = 0) =>
  typeof v === "number" && Number.isFinite(v) ? v : padrao;
const numeroOuNulo = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const texto = (v: unknown) =>
  v === null || v === undefined || v === "" ? null : String(v);

/** Aplica `traduzir` nas linhas de { data: [...] } que passam em `ehNova`. */
function linhas(
  ehNova: (l: Linha) => boolean,
  traduzir: (l: Linha) => Linha,
) {
  return (payload: unknown) => {
    if (!payload || typeof payload !== "object") return payload;
    const data = (payload as { data?: unknown }).data;
    if (!Array.isArray(data)) return payload;
    return {
      ...payload,
      data: data.map((l) =>
        l && typeof l === "object" && ehNova(l as Linha)
          ? traduzir(l as Linha)
          : l,
      ),
    };
  };
}

const temValorPago = (l: Linha) => "valor_pago" in l;

/** /analise/porte: uma linha por porte. */
export const portesNovos = linhas(temValorPago, (l) => ({
  tipo_empresa: texto(l.porte) ?? "NÃO INFORMADO",
  valor_total: numero(l.valor_pago),
  quantidade_itens: numero(l.qtd_pagamentos),
  quantidade_licitacoes: numero(l.qtd_empenhos),
  percentual_financeiro: numero(l.percentual_valor),
}));

/** /analise/municipio: valor pago e share MPE por município contratante. */
export const municipiosNovos = linhas(temValorPago, (l) => ({
  codigo_municipio: String(l.codigo_municipio ?? ""),
  nome_municipio: texto(l.nome_municipio),
  valor_total: numero(l.valor_pago),
  quantidade_itens: 0,
  quantidade_licitacoes: 0,
  percentual_financeiro: numero(l.percentual_valor),
  valor_mpe: numeroOuNulo(l.valor_mpe),
  share_mpe: numeroOuNulo(l.share_mpe),
}));

/** /analise/origem-municipio: valor pago por cidade sede do fornecedor. */
export const origensNovas = linhas(temValorPago, (l) => ({
  municipio: texto(l.municipio_empresa),
  uf: texto(l.uf_empresa),
  valor_total: numero(l.valor_pago),
  quantidade_empresas: numeroOuNulo(l.qtd_fornecedores),
  percentual_financeiro: numero(l.percentual_valor),
}));

/** /analise/natureza: as 7 naturezas (elemento e categoria). */
export const naturezasNovas = linhas(temValorPago, (l) => ({
  codigo_natureza: texto(l.elemento),
  descricao_natureza: texto(l.categoria),
  valor_total: numero(l.valor_pago),
  quantidade_licitacoes: numeroOuNulo(l.qtd_empenhos),
  percentual_total: numero(l.percentual_total),
}));

/** /analise/anual: o share MPE do ano tinha outro nome. */
export const anuaisNovos = linhas(
  (l) => "share_mpe" in l && !("percentual_financeiro_mpe" in l),
  (l) => ({ ...l, percentual_financeiro_mpe: numeroOuNulo(l.share_mpe) }),
);

/**
 * /analise/mensal: agora vem uma linha por mês E porte. As telas usam uma
 * linha por mês, então os portes de cada mês são somados.
 */
export function mesesNovos(payload: unknown) {
  if (!payload || typeof payload !== "object") return payload;
  const data = (payload as { data?: unknown }).data;
  if (
    !Array.isArray(data) ||
    !data.some((l) => l && typeof l === "object" && "ano_mes" in l)
  )
    return payload;
  const total = new Map<string, number>();
  for (const l of data as Linha[]) {
    const mes = String(l.ano_mes ?? "");
    if (!/^\d{4}-\d{2}$/.test(mes)) continue;
    total.set(mes, (total.get(mes) ?? 0) + numero(l.valor_pago));
  }
  const soma = [...total.values()].reduce((s, v) => s + v, 0);
  return {
    ...payload,
    data: [...total]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([mes, valor]) => ({
        mes,
        valor_total: valor,
        quantidade_itens: 0,
        quantidade_licitacoes: 0,
        percentual_financeiro: soma > 0 ? (valor / soma) * 100 : 0,
      })),
  };
}
