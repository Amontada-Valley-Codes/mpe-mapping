import { apiFetch } from "@/lib/api/client";
import type {
  FiguraPlotly,
  FiltroApuracao,
  IndicadoresPorte,
} from "@/features/analytics/types/indicadores";

/**
 * Contrato real (validado via Swagger, set/2026). Este módulo já está
 * conectado à API real e não usa dados de demonstração — qualquer falha
 * (rede, backend fora do ar, resposta inesperada) aparece como erro real
 * na tela, sem fallback silencioso.
 *
 * GET /mpe-mapping/analise?municipio_codigo&ano_inicio&ano_fim
 *   -> { total_empresas, micro_empresas, pequenas_empresas, me_epp,
 *        demais_empresas, percentual_me, percentual_epp,
 *        percentual_me_epp, valor_total, valor_me, valor_epp,
 *        valor_me_epp, valor_demais, percentual_valor_me,
 *        percentual_valor_epp, percentual_valor_me_epp,
 *        percentual_valor_demais }
 *   (valores monetários em reais, float — convertidos para centavos aqui)
 *
 * GET /mpe-mapping/graficos/coluna e /mpe-mapping/graficos/pizza
 *   -> figura Plotly completa ({ data, layout }), para uso direto no
 *      react-plotly.js.
 */
type IndicadoresApi = {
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
};

function reaisParaCentavosSeguro(valor: number): number {
  return Math.round(valor * 100);
}

function converterIndicadores(api: IndicadoresApi): IndicadoresPorte {
  return {
    totalEmpresas: api.total_empresas,
    microEmpresas: api.micro_empresas,
    pequenasEmpresas: api.pequenas_empresas,
    meEpp: api.me_epp,
    demaisEmpresas: api.demais_empresas,
    percentualMe: api.percentual_me,
    percentualEpp: api.percentual_epp,
    percentualMeEpp: api.percentual_me_epp,
    valorTotalCentavos: reaisParaCentavosSeguro(api.valor_total),
    valorMeCentavos: reaisParaCentavosSeguro(api.valor_me),
    valorEppCentavos: reaisParaCentavosSeguro(api.valor_epp),
    valorMeEppCentavos: reaisParaCentavosSeguro(api.valor_me_epp),
    valorDemaisCentavos: reaisParaCentavosSeguro(api.valor_demais),
    percentualValorMe: api.percentual_valor_me,
    percentualValorEpp: api.percentual_valor_epp,
    percentualValorMeEpp: api.percentual_valor_me_epp,
    percentualValorDemais: api.percentual_valor_demais,
  };
}

function montarQuery(filtro: FiltroApuracao): string {
  const params = new URLSearchParams();

  if (filtro.municipioCodigo) {
    params.set("municipio_codigo", filtro.municipioCodigo);
  }

  if (filtro.anoInicio !== undefined) {
    params.set("ano_inicio", String(filtro.anoInicio));
  }

  if (filtro.anoFim !== undefined) {
    params.set("ano_fim", String(filtro.anoFim));
  }

  const query = params.toString();

  return query ? `?${query}` : "";
}

/**
 * Busca os indicadores de participação de MPE para o recorte informado.
 * Retorna `null` quando a API responde sem nenhuma empresa no recorte
 * (estado "sem dados"), e propaga qualquer erro real de comunicação.
 */
export async function buscarIndicadores(
  filtro: FiltroApuracao,
): Promise<IndicadoresPorte | null> {
  const resultado = await apiFetch<IndicadoresApi>(
    `/mpe-mapping/analise${montarQuery(filtro)}`,
  );

  const convertido = converterIndicadores(resultado);

  return convertido.totalEmpresas === 0 ? null : convertido;
}

/** Busca a figura Plotly pronta do gráfico de colunas (valor por porte). */
export async function buscarGraficoColuna(
  filtro: FiltroApuracao,
): Promise<FiguraPlotly> {
  return apiFetch<FiguraPlotly>(`/mpe-mapping/graficos/coluna${montarQuery(filtro)}`);
}

/** Busca a figura Plotly pronta do gráfico de pizza (empresas por porte). */
export async function buscarGraficoPizza(
  filtro: FiltroApuracao,
): Promise<FiguraPlotly> {
  return apiFetch<FiguraPlotly>(`/mpe-mapping/graficos/pizza${montarQuery(filtro)}`);
}
