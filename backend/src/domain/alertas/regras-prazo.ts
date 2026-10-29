import { TipoAlerta } from '../enums/tipo-alerta.enum';
import { diaCivil, diferencaEmDias } from './datas-alerta';
import type { LicitacaoPncp } from './licitacao-pncp';

export type TipoAvisoPrazo =
  typeof TipoAlerta.PRAZO_3_DIAS | typeof TipoAlerta.PRAZO_1_DIA;

export type AvisoPrazo = {
  tipo: TipoAvisoPrazo;
  /** Chave de controle de envio, única por empresa. */
  chave: string;
  licitacao: LicitacaoPncp;
  diasRestantes: number;
};

/**
 * Aberta para proposta: tem prazo informado, o prazo ainda não passou e a licitação
 * não foi homologada. Sem prazo, nunca gera aviso de prazo.
 */
export function estaAbertaParaProposta(
  licitacao: LicitacaoPncp,
  agora: Date,
): boolean {
  return (
    licitacao.dataEncerramentoProposta !== null &&
    licitacao.dataEncerramentoProposta.getTime() > agora.getTime() &&
    licitacao.valorHomologado === null
  );
}

/** Dias de calendário até o encerramento (0 = hoje), ou null se não há prazo. */
export function diasAteEncerramento(
  licitacao: LicitacaoPncp,
  agora: Date,
): number | null {
  return licitacao.dataEncerramentoProposta === null
    ? null
    : diferencaEmDias(agora, licitacao.dataEncerramentoProposta);
}

/**
 * Qual aviso cabe a quem falta `dias` dias. É por faixa, e não por dia exato,
 * para o job não perder o aviso se ficar um dia parado: 2 a 3 dias é o aviso de
 * "3 dias" e 0 a 1 dia é o de "1 dia" (neste caso o de "3 dias" que ficou para trás
 * não é mais enviado).
 */
export function tipoDoAvisoDePrazo(dias: number): TipoAvisoPrazo | null {
  if (dias >= 2 && dias <= 3) {
    return TipoAlerta.PRAZO_3_DIAS;
  }

  if (dias >= 0 && dias <= 1) {
    return TipoAlerta.PRAZO_1_DIA;
  }

  return null;
}

export function chaveAvisoPrazo(
  tipo: TipoAvisoPrazo,
  numeroControlePncp: string,
): string {
  return `${tipo}:${numeroControlePncp}`;
}

/** Um resumo por dia de calendário: repetir o job no mesmo dia gera a mesma chave. */
export function chaveResumo(agora: Date): string {
  return `${TipoAlerta.RESUMO}:${diaCivil(agora)}`;
}

/**
 * Avisos de prazo que ainda precisam sair, entre as licitações que a empresa acompanha.
 * Mais urgentes primeiro. Descarta o que já foi enviado.
 */
export function selecionarAvisosDePrazo(
  licitacoes: readonly LicitacaoPncp[],
  agora: Date,
  chavesJaEnviadas: ReadonlySet<string>,
): AvisoPrazo[] {
  const avisos: AvisoPrazo[] = [];
  const vistas = new Set<string>();

  for (const licitacao of licitacoes) {
    if (vistas.has(licitacao.numeroControlePncp)) {
      continue;
    }

    vistas.add(licitacao.numeroControlePncp);

    if (!estaAbertaParaProposta(licitacao, agora)) {
      continue;
    }

    const diasRestantes = diasAteEncerramento(licitacao, agora);
    const tipo =
      diasRestantes === null ? null : tipoDoAvisoDePrazo(diasRestantes);

    if (diasRestantes === null || tipo === null) {
      continue;
    }

    const chave = chaveAvisoPrazo(tipo, licitacao.numeroControlePncp);

    if (chavesJaEnviadas.has(chave)) {
      continue;
    }

    avisos.push({ tipo, chave, licitacao, diasRestantes });
  }

  return avisos.sort(
    (a, b) =>
      a.diasRestantes - b.diasRestantes ||
      a.licitacao.dataEncerramentoProposta!.getTime() -
        b.licitacao.dataEncerramentoProposta!.getTime() ||
      a.licitacao.numeroControlePncp.localeCompare(
        b.licitacao.numeroControlePncp,
      ),
  );
}
