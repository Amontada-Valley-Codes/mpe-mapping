import { describe, expect, it, jest } from '@jest/globals';
import { UnrecoverableError, type Job } from 'bullmq';

import { ProcessamentoEncerradoError } from './processamento-encerrado.error';
import type { ResultadoProcessamento } from '../../application/documentos/use-cases/processar-documento.use-case';
import type { DadosJobDocumento } from './documentos-queue.config';
import {
  classificarFalhaDoJob,
  registrarEventosDoWorker,
  type EmissorDeEventosDoWorker,
  type FecharDocumentoComFalha,
  type LoggerDoWorker,
} from './documentos-worker-eventos';

type Ouvintes = Record<string, (...args: never[]) => void>;

function criar() {
  const ouvintes: Ouvintes = {};

  const worker = {
    on: (evento: string, ouvinte: (...args: never[]) => void) => {
      ouvintes[evento] = ouvinte;
    },
  } as unknown as EmissorDeEventosDoWorker;

  const logs: { nivel: 'log' | 'warn' | 'error'; json: Record<string, unknown>; texto: string }[] = [];
  const registrar = (nivel: 'log' | 'warn' | 'error') => (texto: string) => {
    logs.push({ nivel, json: JSON.parse(texto) as Record<string, unknown>, texto });
  };
  const logger: LoggerDoWorker = {
    log: registrar('log'),
    warn: registrar('warn'),
    error: registrar('error'),
  };

  const fecharDocumento = jest.fn<FecharDocumentoComFalha>();
  fecharDocumento.mockResolvedValue(undefined);

  registrarEventosDoWorker(worker, { logger, fecharDocumento });

  const emitir = (evento: string, ...args: unknown[]) =>
    (ouvintes[evento] as unknown as (...a: unknown[]) => void)(...args);

  return { logs, fecharDocumento, emitir };
}

function criarJob(
  extra: { attemptsMade?: number; attempts?: number } = {},
): Job<DadosJobDocumento> {
  return {
    id: 'documento:doc1:v2',
    attemptsMade: extra.attemptsMade ?? 1,
    opts: { attempts: extra.attempts ?? 3 },
    data: { documentoId: 'doc1', versao: 2, requestId: 'req-12345678' },
  } as unknown as Job<DadosJobDocumento>;
}

const esperarMicrotarefas = () => new Promise((resolve) => setImmediate(resolve));

describe('registrarEventosDoWorker', () => {
  it('registra a conclusão com identificadores e o resultado', () => {
    const c = criar();

    c.emitir('completed', criarJob(), { resultado: 'CONCLUIDO' } as ResultadoProcessamento);

    expect(c.logs).toHaveLength(1);
    expect(c.logs[0]).toEqual({
      nivel: 'log',
      texto: expect.any(String),
      json: {
        evento: 'job_concluido',
        jobId: 'documento:doc1:v2',
        documentoId: 'doc1',
        versao: 2,
        requestId: 'req-12345678',
        tentativa: 1,
        maxTentativas: 3,
        resultado: 'CONCLUIDO',
      },
    });
  });

  it('falha com tentativas restantes é registrada como "vai repetir" (aviso) e não fecha o documento', () => {
    const c = criar();

    c.emitir('failed', criarJob({ attemptsMade: 1 }), new Error('OCR fora do ar'));

    expect(c.logs[0]).toEqual(
      expect.objectContaining({
        nivel: 'warn',
        json: expect.objectContaining({
          evento: 'job_vai_repetir',
          tipoFalha: 'TEMPORARIA',
          codigo: 'ERRO_TRANSITORIO',
          jobId: 'documento:doc1:v2',
          documentoId: 'doc1',
          versao: 2,
          tentativa: 1,
          maxTentativas: 3,
          requestId: 'req-12345678',
        }),
      }),
    );
    expect(c.fecharDocumento).not.toHaveBeenCalled();
  });

  it('falha definitiva do orquestrador é erro e não fecha de novo (já foi fechado)', () => {
    const c = criar();

    c.emitir('failed', criarJob({ attemptsMade: 1 }), new UnrecoverableError('PDF_INVALIDO'));

    expect(c.logs[0]).toEqual(
      expect.objectContaining({
        nivel: 'error',
        json: expect.objectContaining({
          evento: 'job_falhou_definitivamente',
          tipoFalha: 'DEFINITIVA',
          codigo: 'PDF_INVALIDO',
        }),
      }),
    );
    expect(c.fecharDocumento).not.toHaveBeenCalled();
  });

  it('temporária com tentativas esgotadas continua "temporária" no log (não vira definitiva)', () => {
    const c = criar();

    c.emitir(
      'failed',
      criarJob({ attemptsMade: 3 }),
      new ProcessamentoEncerradoError('TEMPORARIA', 'ERRO_TRANSITORIO'),
    );

    expect(c.logs[0]).toEqual(
      expect.objectContaining({
        nivel: 'error',
        json: expect.objectContaining({
          evento: 'job_falhou_definitivamente',
          tipoFalha: 'TEMPORARIA',
          codigo: 'ERRO_TRANSITORIO',
        }),
      }),
    );
    // o orquestrador já fechou o documento: não fecha de novo
    expect(c.fecharDocumento).not.toHaveBeenCalled();
  });

  it('job travado que o BullMQ abandonou fecha o documento como falha temporária esgotada', async () => {
    const c = criar();

    c.emitir(
      'failed',
      criarJob({ attemptsMade: 1, attempts: 3 }),
      new Error('job stalled more than allowable limit'),
    );
    await esperarMicrotarefas();

    // attemptsMade 1 de 3: ainda haveria tentativas, então só avisa.
    expect(c.fecharDocumento).not.toHaveBeenCalled();

    c.emitir(
      'failed',
      criarJob({ attemptsMade: 3, attempts: 3 }),
      new Error('job stalled more than allowable limit'),
    );
    await esperarMicrotarefas();

    expect(c.fecharDocumento).toHaveBeenCalledWith(
      { documentoId: 'doc1', versao: 2 },
      { tipo: 'TEMPORARIA', codigo: 'JOB_TRAVADO' },
      { jobId: 'documento:doc1:v2', requestId: 'req-12345678', tentativa: 3 },
    );
  });

  it('erro inesperado na última tentativa também fecha o documento', async () => {
    const c = criar();

    c.emitir('failed', criarJob({ attemptsMade: 3 }), new Error("Can't reach database server"));
    await esperarMicrotarefas();

    expect(c.fecharDocumento).toHaveBeenCalledWith(
      { documentoId: 'doc1', versao: 2 },
      { tipo: 'TEMPORARIA', codigo: 'ERRO_TRANSITORIO' },
      expect.objectContaining({ tentativa: 3 }),
    );
    expect(c.logs[0]?.json.evento).toBe('job_falhou_definitivamente');
  });

  it('falha ao fechar o documento é registrada e não vira erro não tratado', async () => {
    const c = criar();
    c.fecharDocumento.mockRejectedValue(new Error('banco fora'));

    c.emitir('failed', criarJob({ attemptsMade: 3 }), new Error('boom'));
    await esperarMicrotarefas();

    const aviso = c.logs.find((l) => l.json.evento === 'fechamento_apos_falha_nao_gravado');
    expect(aviso).toBeDefined();
    expect(aviso?.json).toEqual(
      expect.objectContaining({ documentoId: 'doc1', versao: 2, motivo: 'Error' }),
    );
  });

  it('job ausente no evento é registrado sem tentar fechar nada', () => {
    const c = criar();

    c.emitir('failed', undefined, new Error('job stalled more than allowable limit'));

    expect(c.logs[0]).toEqual(
      expect.objectContaining({
        nivel: 'error',
        json: expect.objectContaining({ evento: 'job_falhou', codigo: 'JOB_TRAVADO' }),
      }),
    );
    expect(c.fecharDocumento).not.toHaveBeenCalled();
  });

  it('job travado gera aviso', () => {
    const c = criar();

    c.emitir('stalled', 'documento:doc1:v2');

    expect(c.logs[0]).toEqual(
      expect.objectContaining({
        nivel: 'warn',
        json: { evento: 'job_travado', jobId: 'documento:doc1:v2' },
      }),
    );
  });

  it('erro de conexão registra apenas o código, sem host, usuário ou senha', () => {
    const c = criar();
    const erro = Object.assign(new Error('connect ECONNREFUSED redis://u:segredo@10.0.0.9:6379'), {
      code: 'ECONNREFUSED',
    });

    c.emitir('error', erro);

    expect(c.logs[0]?.json).toEqual({
      evento: 'redis_erro',
      papel: 'worker',
      motivo: 'ECONNREFUSED',
    });
    expect(c.logs[0]?.texto).not.toContain('segredo');
    expect(c.logs[0]?.texto).not.toContain('10.0.0.9');
  });

  it('nenhum log inclui a mensagem crua do erro (pode conter dados do documento)', () => {
    const c = criar();

    c.emitir(
      'failed',
      criarJob({ attemptsMade: 3 }),
      new Error('Falha lendo CNPJ 11.222.333/0001-81 de Maria da Silva'),
    );

    for (const { texto } of c.logs) {
      expect(texto).not.toContain('Maria');
      expect(texto).not.toContain('11.222.333');
    }
  });
});

describe('classificarFalhaDoJob', () => {
  it('ProcessamentoEncerradoError preserva o tipo original', () => {
    expect(classificarFalhaDoJob(new ProcessamentoEncerradoError('TEMPORARIA', 'TIMEOUT_PROCESSAMENTO'))).toEqual({
      tipo: 'TEMPORARIA',
      codigo: 'TIMEOUT_PROCESSAMENTO',
    });
    expect(classificarFalhaDoJob(new ProcessamentoEncerradoError('DEFINITIVA', 'PDF_INVALIDO'))).toEqual({
      tipo: 'DEFINITIVA',
      codigo: 'PDF_INVALIDO',
    });
  });

  it('UnrecoverableError carrega o código escolhido pelo orquestrador', () => {
    expect(classificarFalhaDoJob(new UnrecoverableError('HASH_DIVERGENTE'))).toEqual({
      tipo: 'DEFINITIVA',
      codigo: 'HASH_DIVERGENTE',
    });
  });

  it('job travado é temporário', () => {
    expect(classificarFalhaDoJob(new Error('job stalled more than allowable limit'))).toEqual({
      tipo: 'TEMPORARIA',
      codigo: 'JOB_TRAVADO',
    });
  });

  it('demais erros seguem o classificador do domínio', () => {
    expect(classificarFalhaDoJob(new Error('ECONNRESET'))).toEqual({
      tipo: 'TEMPORARIA',
      codigo: 'ERRO_TRANSITORIO',
    });
  });
});
