import { UnrecoverableError, type Job } from 'bullmq';

import {
  classificarErroProcessamento,
  type ClassificacaoErro,
} from '../../application/documentos/processamento/classificar-erro';
import type { ResultadoProcessamento } from '../../application/documentos/use-cases/processar-documento.use-case';
import type { DadosJobDocumento } from './documentos-queue.config';
import { ProcessamentoEncerradoError } from './processamento-encerrado.error';
import { descreverErroRedis } from './redis.config';

export type LoggerDoWorker = {
  log(mensagem: string): void;
  warn(mensagem: string): void;
  error(mensagem: string): void;
};

export type FecharDocumentoComFalha = (
  alvo: { documentoId: string; versao: number },
  classificacao: ClassificacaoErro,
  contexto: { jobId: string; requestId?: string; tentativa: number },
) => Promise<void>;

/** Só o que o monitoramento usa do Worker (facilita testar sem Redis). */
export type EmissorDeEventosDoWorker = {
  on(evento: 'completed', ouvinte: (job: Job<DadosJobDocumento>, resultado: ResultadoProcessamento) => void): unknown;
  on(evento: 'failed', ouvinte: (job: Job<DadosJobDocumento> | undefined, erro: Error) => void): unknown;
  on(evento: 'stalled', ouvinte: (jobId: string) => void): unknown;
  on(evento: 'error', ouvinte: (erro: Error) => void): unknown;
};

const TRAVADO = /stalled/i;

function identificar(job: Job<DadosJobDocumento>) {
  return {
    jobId: job.id,
    documentoId: job.data.documentoId,
    versao: job.data.versao,
    requestId: job.data.requestId,
    tentativa: job.attemptsMade,
    maxTentativas: job.opts.attempts ?? 1,
  };
}

/** Código seguro da falha, sem expor a mensagem original do erro. */
export function classificarFalhaDoJob(erro: Error): ClassificacaoErro {
  if (erro instanceof ProcessamentoEncerradoError) {
    // Mantém o tipo original: temporária esgotada não vira "definitiva".
    return { tipo: erro.tipo, codigo: erro.message };
  }

  if (erro instanceof UnrecoverableError) {
    // O orquestrador usa o código como mensagem.
    return { tipo: 'DEFINITIVA', codigo: erro.message };
  }

  if (TRAVADO.test(erro.message)) {
    return { tipo: 'TEMPORARIA', codigo: 'JOB_TRAVADO' };
  }

  return classificarErroProcessamento(erro);
}

/**
 * Observabilidade do worker (ATL-0808). Cada evento vira uma linha JSON com
 * jobId, documentoId, versão, tentativa, requestId e um código seguro. Nunca
 * registra texto do documento, mensagens cruas de erro, URLs nem credenciais.
 *
 * Também garante o estado final: se o BullMQ desiste do job sem que o
 * orquestrador tenha registrado a falha (job travado várias vezes, banco fora
 * na última tentativa), o documento é fechado como FALHOU aqui.
 */
export function registrarEventosDoWorker(
  worker: EmissorDeEventosDoWorker,
  dependencias: {
    logger: LoggerDoWorker;
    fecharDocumento: FecharDocumentoComFalha;
  },
): void {
  const { logger, fecharDocumento } = dependencias;

  worker.on('completed', (job, resultado) => {
    logger.log(
      JSON.stringify({
        evento: 'job_concluido',
        ...identificar(job),
        resultado: resultado?.resultado,
      }),
    );
  });

  worker.on('stalled', (jobId) => {
    logger.warn(JSON.stringify({ evento: 'job_travado', jobId }));
  });

  worker.on('error', (erro) => {
    // Só o código (ECONNREFUSED...): a mensagem pode carregar host e credenciais.
    logger.warn(
      JSON.stringify({
        evento: 'redis_erro',
        papel: 'worker',
        motivo: descreverErroRedis(erro),
      }),
    );
  });

  worker.on('failed', (job, erro) => {
    const classificacao = classificarFalhaDoJob(erro);
    const desistiu = erro instanceof UnrecoverableError;

    if (!job) {
      logger.error(
        JSON.stringify({
          evento: 'job_falhou',
          tipoFalha: classificacao.tipo,
          codigo: classificacao.codigo,
        }),
      );

      return;
    }

    const dados = identificar(job);
    const encerrado = desistiu || dados.tentativa >= dados.maxTentativas;

    const registro = JSON.stringify({
      evento: encerrado ? 'job_falhou_definitivamente' : 'job_vai_repetir',
      ...dados,
      tipoFalha: classificacao.tipo,
      codigo: classificacao.codigo,
    });

    if (encerrado) {
      logger.error(registro);
    } else {
      logger.warn(registro);
    }

    // Quando o orquestrador falhou o job (UnrecoverableError) ele já fechou o
    // documento. Nos demais casos finais, fecha aqui (idempotente).
    if (encerrado && !desistiu) {
      void fecharDocumento(
        { documentoId: dados.documentoId, versao: dados.versao },
        classificacao,
        {
          jobId: String(dados.jobId),
          requestId: dados.requestId,
          tentativa: dados.tentativa,
        },
      ).catch((falha: unknown) => {
        logger.error(
          JSON.stringify({
            evento: 'fechamento_apos_falha_nao_gravado',
            jobId: dados.jobId,
            documentoId: dados.documentoId,
            versao: dados.versao,
            motivo: falha instanceof Error ? falha.name : 'desconhecido',
          }),
        );
      });
    }
  });
}
