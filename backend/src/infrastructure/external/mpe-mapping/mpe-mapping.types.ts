export interface MpeMappingAnaliseQuery {
  municipio_codigo?: string;
  ano_inicio?: number;
  ano_fim?: number;
  /** Ano do orçamento do empenho. */
  exercicio?: number;
  /** Repetíveis: viram ?elemento=30&elemento=39. */
  elemento?: string[];
  orgao?: string[];
  porte?: string[];
  /** Agrupamento das análises que aceitam (porte, classificacao, natureza, orgao). */
  por?: string;
  /** Quantidade de linhas das análises que aceitam. */
  top?: number;
  /** Meta de share MPE por órgão (KPI-17), em %. */
  meta?: number;
  /** Ordem dos rankings (ranking-orgaos, ranking-municipios, ranking-funcao). */
  ordem?: 'maiores' | 'menores';
  /** Escala do heatmap-mes-natureza: R$ ou % do mês. */
  modo?: 'valor' | 'share';
}

/** Filtros das rotas /pncp/* do serviço de dados. */
export interface PncpQuery {
  codigo_ibge?: string;
  data_inicio?: string;
  data_fim?: string;
  modalidade?: number;
  situacao?: number;
  orgao_cnpj?: string;
  esfera?: string;
  pagina?: number;
  tamanho?: number;
}

export interface MpeMappingMunicipio {
  codigo_municipio: string;
  nome_municipio: string;
  codigo_municipio_ibge: string | null;
  codigo_municipio_geonames?: string | null;
}

export interface MpeMappingMunicipiosResponse {
  name?: string;

  elements: MpeMappingMunicipio[];

  links?: Array<{
    rel: string;
    title: string;
    href: string;
  }>;
}

/** Análises novas devolvem uma lista de linhas; as antigas, um objeto. */
export type MpeMappingAnaliseResponse =
  Array<Record<string, unknown>> | { [key: string]: unknown };

export interface MpeMappingGraficoResponse {
  data?: unknown[];

  layout?: Record<string, unknown>;

  [key: string]: unknown;
}

export interface MpeMappingKpi {
  id: string;
  chave: string;
  nome: string;
  valor: number | null;
  unidade: string;
  numerador?: number | null;
  denominador?: number | null;
  formula: string;
  cobertura: number | null;
  detalhes?: Record<string, unknown> | null;
}

export interface MpeMappingKpisResponse {
  cobertura_cadastral: number | null;
  alerta_cobertura: boolean;
  ressalva: string;
  kpis: MpeMappingKpi[];
}
