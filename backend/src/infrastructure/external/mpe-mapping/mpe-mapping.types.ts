export interface MpeMappingAnaliseQuery {
  municipio_codigo?: string;
  ano_inicio?: number;
  ano_fim?: number;
}

export interface MpeMappingAnaliseResponse {
  total_empresas: number;
  micro_empresas: number;
  pequenas_empresas: number;
  me_epp: number;
  demais_empresas: number;

  percentual_me: number;
  percentual_epp: number;
  percentual_me_epp: number;

  valor_total: number;
  valor_me: number;
  valor_epp: number;
  valor_me_epp: number;
  valor_demais: number;

  percentual_valor_me: number;
  percentual_valor_epp: number;
  percentual_valor_me_epp: number;
  percentual_valor_demais: number;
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

export interface MpeMappingPieChartResponse {
  data: Array<{
    labels?: string[];
    values?: {
      dtype?: string;
      bdata?: string;
    };
    type?: string;
    name?: string;
    title?: {
      text?: string;
    };
  }>;

  layout?: {
    title?: {
      text?: string;
    };
  };
}

export interface MpeMappingColumnChartResponse {
  [key: string]: unknown;
}