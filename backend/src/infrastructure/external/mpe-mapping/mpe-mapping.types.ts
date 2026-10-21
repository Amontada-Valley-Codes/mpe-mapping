export interface MpeMappingAnaliseQuery {
  municipio_codigo?: string;
  ano_inicio?: number;
  ano_fim?: number;
}

export interface MpeMappingMunicipio {
  codigo_municipio: string;
  nome_municipio: string;
  codigo_municipio_ibge: string | null;
  codigo_municipio_geonames: string | null;
}

export interface MpeMappingMunicipiosResponse {
  name: string;

  elements: MpeMappingMunicipio[];

  links: Array<{
    rel: string;
    title: string;
    href: string;
  }>;
}

export interface MpeMappingAnaliseResponse {
  [key: string]: unknown;
}

export interface MpeMappingGraficoResponse {
  data?: unknown[];

  layout?: Record<string, unknown>;

  [key: string]: unknown;
}