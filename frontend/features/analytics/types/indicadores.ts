/**
 * Modelo de domínio do Módulo Analítico.
 *
 * Alinhado ao contrato real do backend (`GET /mpe-mapping/analise`),
 * validado via Swagger em setembro/2026. Não inclui campos que o backend
 * ainda não implementa — MEI separado de ME, origem geográfica do
 * fornecedor e natureza da despesa fazem parte da visão original do ERS,
 * mas exigem endpoints que não existem hoje. Quando existirem, entram
 * aqui como uma extensão do contrato, não como dado inventado no
 * frontend.
 *
 * Dinheiro trafega como inteiro em centavos no frontend (ver
 * lib/money.ts), convertido a partir do valor em reais (float) que o
 * backend retorna.
 */

export type FiltroApuracao = {
  /** Código interno do município (`codigo_municipio`, ex.: "057"), não o código IBGE. */
  municipioCodigo?: string;
  anoInicio?: number;
  anoFim?: number;
};

export type IndicadoresPorte = {
  totalEmpresas: number;
  microEmpresas: number;
  pequenasEmpresas: number;
  /** Já vem somado pelo backend (Microempresa + EPP). */
  meEpp: number;
  demaisEmpresas: number;

  percentualMe: number;
  percentualEpp: number;
  percentualMeEpp: number;

  valorTotalCentavos: number;
  valorMeCentavos: number;
  valorEppCentavos: number;
  valorMeEppCentavos: number;
  valorDemaisCentavos: number;

  percentualValorMe: number;
  percentualValorEpp: number;
  percentualValorMeEpp: number;
  percentualValorDemais: number;
};

/**
 * Figura Plotly crua, no mesmo formato retornado por
 * `/mpe-mapping/graficos/coluna` e `/mpe-mapping/graficos/pizza` —
 * passada diretamente para o `react-plotly.js`, sem reinterpretação.
 */
export type FiguraPlotly = {
  data: unknown[];
  layout: Record<string, unknown>;
};
