import { UnrecoverableError } from 'bullmq';

import type { TipoFalhaProcessamento } from '../../domain/entities/processamento-documento.entity';

/**
 * Falha que o orquestrador já registrou e que não deve mais ser repetida.
 * É um UnrecoverableError (o BullMQ não tenta de novo) que também guarda o tipo
 * original: uma falha temporária com tentativas esgotadas continua sendo
 * "TEMPORARIA" nos logs, e não vira "DEFINITIVA".
 */
export class ProcessamentoEncerradoError extends UnrecoverableError {
  constructor(
    public readonly tipo: TipoFalhaProcessamento,
    codigo: string,
  ) {
    // A mensagem é o código seguro: é o que aparece em failedReason.
    super(codigo);
  }
}
