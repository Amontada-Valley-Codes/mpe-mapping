import { Injectable } from '@nestjs/common';

import { MpeMappingClient } from '../../../infrastructure/external/mpe-mapping/mpe-mapping.client';
import { mesesSemPublicacaoVazios, ultimaCompetencia } from '../mensal';

import {
  MpeMappingAnaliseQuery,
  MpeMappingAnaliseResponse,
  MpeMappingGraficoResponse,
  MpeMappingKpi,
  MpeMappingKpisResponse,
  MpeMappingMunicipiosResponse,
} from '../../../infrastructure/external/mpe-mapping/mpe-mapping.types';
import {
  AnaliseDados,
  GraficoDados,
} from '../../../infrastructure/external/mpe-mapping/rotas-dados';

/** De quanto em quanto tempo conferir se a base ganhou uma competência nova. */
export const VALIDADE_COMPETENCIA_MS = 5 * 60 * 1000;

@Injectable()
export class ConsultarDashboardService {
  constructor(
    private readonly mpeMapping: MpeMappingClient,
  ) {}

  municipios(): Promise<MpeMappingMunicipiosResponse> {
    return this.mpeMapping.getMunicipios();
  }

  analise(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnalise(query);
  }

  analisePorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnalisePorte(query);
  }

  analiseOrigem(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnaliseOrigem(query);
  }

  analiseOrigemPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnaliseOrigemPorPorte(query);
  }

  analiseOrigemMunicipio(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnaliseOrigemMunicipio(query);
  }

  analiseMunicipio(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnaliseMunicipio(query);
  }

  async analiseMensal(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return mesesSemPublicacaoVazios(
      await this.mpeMapping.getAnaliseMensal(query),
    );
  }

  private atualizacao: { valor: string | null; ate: number } | null = null;

  /**
   * Última competência carregada na base, para o selo "Dados até ago/2026".
   * Conferida a cada 5 minutos direto no serviço de dados. Quando muda (nova
   * carga do TCE-CE), o cache de respostas do backend é descartado, para os
   * painéis não mostrarem números de antes da carga.
   */
  async ultimaCompetencia(agora = Date.now()): Promise<string | null> {
    if (this.atualizacao && this.atualizacao.ate > agora)
      return this.atualizacao.valor;
    const valor = ultimaCompetencia(
      await this.mpeMapping.getAnaliseMensalAtual(),
    );
    if (this.atualizacao && this.atualizacao.valor !== valor)
      this.mpeMapping.limparCache();
    this.atualizacao = { valor, ate: agora + VALIDADE_COMPETENCIA_MS };
    return valor;
  }

  analiseAnual(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnaliseAnual(query);
  }

  analiseMpeAnual(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnaliseMpeAnual(query);
  }

  analiseNatureza(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnaliseNatureza(query);
  }

  analiseDiagnostico(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnaliseDiagnostico(query);
  }

  graficoValorPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoValorPorPorte(query);
  }

  graficoPercentualValorPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoPercentualValorPorPorte(
      query,
    );
  }

  graficoMpeVsDemais(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoMpeVsDemais(query);
  }

  graficoEmpresasPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoEmpresasPorPorte(query);
  }

  graficoPercentualEmpresasPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoPercentualEmpresasPorPorte(
      query,
    );
  }

  graficoMeVsEpp(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoMeVsEpp(query);
  }

  graficoValorMedioPorEmpresa(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoValorMedioPorEmpresa(
      query,
    );
  }

  graficoValorMpePorAno(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoValorMpePorAno(query);
  }

  graficoEvolucaoShareMpe(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoEvolucaoShareMpe(query);
  }

  graficoEvolucaoParticipacaoEmpresasMpe(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoEvolucaoParticipacaoEmpresasMpe(
      query,
    );
  }

  graficoCrescimentoMpe(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoCrescimentoMpe(query);
  }

  graficoValorPorOrigem(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoValorPorOrigem(query);
  }

  graficoPercentualPorOrigem(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoPercentualPorOrigem(query);
  }

  graficoValorPorNatureza(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoValorPorNatureza(query);
  }

  graficoPercentualPorNatureza(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoPercentualPorNatureza(
      query,
    );
  }

  graficoValorMpePorNatureza(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoValorMpePorNatureza(query);
  }

  /** Qualquer análise do catálogo do serviço de dados. */
  async analiseNomeada(
    nome: AnaliseDados,
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    const resposta = await this.mpeMapping.getAnaliseNomeada(nome, query);
    return nome === 'mensal' ? mesesSemPublicacaoVazios(resposta) : resposta;
  }

  graficoNomeado(
    nome: GraficoDados,
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.mpeMapping.getGraficoNomeado(nome, query);
  }

  catalogoAnalises(): Promise<unknown> {
    return this.mpeMapping.getCatalogoAnalises();
  }

  catalogoGraficos(): Promise<unknown> {
    return this.mpeMapping.getCatalogoGraficos();
  }

  kpis(query: MpeMappingAnaliseQuery): Promise<MpeMappingKpisResponse> {
    return this.mpeMapping.getKpis(query);
  }

  kpi(chave: string, query: MpeMappingAnaliseQuery): Promise<MpeMappingKpi> {
    return this.mpeMapping.getKpi(chave, query);
  }

  referencia(tipo: 'naturezas' | 'portes'): Promise<unknown> {
    return this.mpeMapping.getReferencia(tipo);
  }
}