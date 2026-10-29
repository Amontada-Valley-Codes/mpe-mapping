import { FrequenciaAlerta } from '../enums/frequencia-alerta.enum';
import { diferencaEmDias } from './datas-alerta';
import type { LicitacaoPncp } from './licitacao-pncp';

/** Quando a empresa nunca recebeu resumo, só olha para trás por este período. */
export const JANELA_PRIMEIRO_RESUMO_DIAS = 7;

/** Máximo de oportunidades novas listadas em um e-mail. */
export const MAX_NOVIDADES_POR_EMAIL = 10;

const DIA_EM_MS = 86_400_000;

export type CriteriosNovidade = {
  /** Código IBGE do município da empresa. Sem ele não há novidade. */
  codigoMunicipio: string | null;
  /** Corte: só entra o que foi publicado depois. Nulo = primeiro resumo. */
  ultimoResumoEm: Date | null;
  /** Oportunidades que a empresa já acompanha (já recebem aviso de prazo). */
  acompanhadas: ReadonlySet<string>;
  agora: Date;
  limite?: number;
};

export type Novidades = {
  itens: LicitacaoPncp[];
  /** Quantas novidades ficaram de fora por causa do limite. */
  restantes: number;
};

/**
 * Ainda vale mostrar: não foi homologada e, se tem prazo, ele não passou.
 * Prazo nulo é aceito (o e-mail dirá "prazo não informado").
 */
export function estaDisponivel(licitacao: LicitacaoPncp, agora: Date): boolean {
  return (
    licitacao.valorHomologado === null &&
    (licitacao.dataEncerramentoProposta === null ||
      licitacao.dataEncerramentoProposta.getTime() > agora.getTime())
  );
}

export function selecionarNovidades(
  licitacoes: readonly LicitacaoPncp[],
  criterios: CriteriosNovidade,
): Novidades {
  const { codigoMunicipio, ultimoResumoEm, acompanhadas, agora } = criterios;
  const limite = Math.max(0, criterios.limite ?? MAX_NOVIDADES_POR_EMAIL);

  if (codigoMunicipio === null) {
    return { itens: [], restantes: 0 };
  }

  const corte =
    ultimoResumoEm ??
    new Date(agora.getTime() - JANELA_PRIMEIRO_RESUMO_DIAS * DIA_EM_MS);

  const vistas = new Set<string>();

  const novas = licitacoes
    .filter((licitacao) => {
      if (vistas.has(licitacao.numeroControlePncp)) {
        return false;
      }

      vistas.add(licitacao.numeroControlePncp);

      return (
        licitacao.codigoIbge === codigoMunicipio &&
        licitacao.dataPublicacao.getTime() > corte.getTime() &&
        !acompanhadas.has(licitacao.numeroControlePncp) &&
        estaDisponivel(licitacao, agora)
      );
    })
    .sort(
      (a, b) =>
        b.dataPublicacao.getTime() - a.dataPublicacao.getTime() ||
        a.numeroControlePncp.localeCompare(b.numeroControlePncp),
    );

  return {
    itens: novas.slice(0, limite),
    restantes: Math.max(0, novas.length - limite),
  };
}

/**
 * O resumo já está na hora? Diário: o último foi em outro dia de calendário.
 * Semanal: passaram 7 dias de calendário ou mais. Sem resumo anterior, está na hora.
 */
export function resumoDevido(
  frequencia: FrequenciaAlerta,
  ultimoResumoEm: Date | null,
  agora: Date,
): boolean {
  if (ultimoResumoEm === null) {
    return true;
  }

  const dias = diferencaEmDias(ultimoResumoEm, agora);

  return frequencia === FrequenciaAlerta.SEMANAL ? dias >= 7 : dias >= 1;
}
