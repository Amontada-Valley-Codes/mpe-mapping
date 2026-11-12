/**
 * Análises e gráficos que o serviço de dados oferece (GET /analise/catalogo e
 * GET /graficos). Só estes nomes são repassados: o backend nunca monta uma URL
 * com texto vindo do usuário sem conferir aqui.
 */
export const ANALISES_DADOS = [
  'porte',
  'natureza',
  'natureza-porte',
  'natureza-mpe',
  'natureza-ano',
  'fluxo',
  'orgao',
  'unidade',
  'mensal',
  'anual',
  'sazonalidade',
  'execucao',
  'prazo',
  'restos-a-pagar',
  'fornecedores',
  'natureza-fornecedores',
  'concentracao',
  'origem',
  'origem-por-porte',
  'origem-municipio',
  'municipio',
  'setor',
  'novos-fornecedores',
  'perfil-mpe',
  'faixas-valor',
  'estornos',
  'alertas',
  'funcao',
  'diagnostico',
] as const;

export const GRAFICOS_DADOS = [
  'valor-por-porte',
  'percentual-valor-por-porte',
  'mpe-vs-demais',
  'empresas-por-porte',
  'percentual-empresas-por-porte',
  'me-vs-epp',
  'valor-medio-por-empresa',
  'valor-mpe-por-ano',
  'evolucao-share-mpe',
  'evolucao-participacao-empresas-mpe',
  'crescimento-mpe',
  'valor-por-origem',
  'percentual-por-origem',
  'valor-por-natureza',
  'percentual-por-natureza',
  'valor-mpe-por-natureza',
  'natureza-por-porte',
  'mensal-mpe-vs-demais',
  'cartoes-kpi',
  'area-acumulada',
  'heatmap-mes-natureza',
  'ranking-orgaos',
  'ranking-municipios',
  'ranking-funcao',
  'pareto-fornecedores',
  'prazo-pagamento',
  'empenhado-pago-estornado',
  'origem-por-porte',
  'origem-municipios',
  'treemap-naturezas',
  'sankey-orgao-natureza-porte',
  'multiplos-por-natureza',
  'waterfall-variacao-anual',
  'faixas-valor-por-porte',
  'setores-cnae-por-porte',
] as const;

/** Análises e gráficos das rotas /pncp/* do serviço de dados. */
export const ANALISES_PNCP = [
  'modalidade',
  'situacao',
  'municipio',
  'orgao',
  'mensal',
  'faixa-valor',
  'concentracao-orgaos',
  'sazonalidade',
  'recorrencia-modalidade-orgao',
  'prazo-modalidade',
] as const;

export const GRAFICOS_PNCP = [
  'valor-por-modalidade',
  'valor-por-mes',
  'economia-por-faixa-valor',
  'prazo-proposta-por-modalidade',
  'sazonalidade-mensal',
] as const;

export type AnalisePncp = (typeof ANALISES_PNCP)[number];
export type GraficoPncp = (typeof GRAFICOS_PNCP)[number];

/** Caminhos de /pncp/* que o backend repassa. */
export type RotaPncp =
  | 'licitacoes'
  | 'analise'
  | `analise/${AnalisePncp}`
  | 'kpis'
  | 'graficos'
  | `graficos/${GraficoPncp}`;

export type AnaliseDados = (typeof ANALISES_DADOS)[number];
export type GraficoDados = (typeof GRAFICOS_DADOS)[number];

/** Chave de KPI: letras minúsculas, números e sublinhado (ex.: share_mpe_natureza_30). */
export const CHAVE_KPI = /^[a-z0-9_]{2,60}$/;

export function ehAnalise(nome: string): nome is AnaliseDados {
  return (ANALISES_DADOS as readonly string[]).includes(nome);
}

export function ehGrafico(nome: string): nome is GraficoDados {
  return (GRAFICOS_DADOS as readonly string[]).includes(nome);
}

export function ehAnalisePncp(nome: string): nome is AnalisePncp {
  return (ANALISES_PNCP as readonly string[]).includes(nome);
}

export function ehGraficoPncp(nome: string): nome is GraficoPncp {
  return (GRAFICOS_PNCP as readonly string[]).includes(nome);
}
