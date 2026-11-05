import type { JobsOptions } from 'bullmq';

export const NOME_FILA_DOCUMENTOS = 'documentos';
export const NOME_JOB_PROCESSAR_DOCUMENTO = 'processar-documento';

export type DadosJobDocumento = {
  documentoId: string;
  versao: number;
  requestId?: string;
};

/** Espera máxima para o Redis aceitar o job antes de tratar como indisponível. */
export const TEMPO_MAXIMO_ENFILEIRAR_MS = 2_000;

/**
 * Política de retentativas (ATL-0805). O retry fica só aqui, no BullMQ: os
 * serviços de leitura/OCR não repetem por conta própria, para não multiplicar
 * as tentativas (3 x 3). `maxTentativas` vem de DOCUMENTO_OCR_MAX_TENTATIVAS.
 */
export function opcoesPadraoDoJob(
  maxTentativas: number,
): Pick<JobsOptions, 'attempts' | 'backoff' | 'removeOnComplete' | 'removeOnFail'> {
  return {
    attempts: maxTentativas,
    backoff: { type: 'exponential', delay: 2_000 },
    // Concluídos saem logo; falhos ficam 7 dias para diagnóstico.
    removeOnComplete: { age: 60 * 60, count: 1_000 },
    removeOnFail: { age: 7 * 24 * 60 * 60 },
  };
}
