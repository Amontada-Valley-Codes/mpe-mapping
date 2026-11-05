import { describe, expect, it } from '@jest/globals';

import {
  ArquivoGrandeDemaisError,
  ArquivoNaoEncontradoError,
  ErroProcessamentoDocumento,
} from '../errors/documento-processamento.errors';
import { DocumentoTimeoutError } from '../services/documento-timeout.service';
import {
  classificarErroProcessamento,
  mensagemSegura,
} from './classificar-erro';

describe('classificarErroProcessamento', () => {
  it('respeita a classificação explícita', () => {
    expect(
      classificarErroProcessamento(new ErroProcessamentoDocumento('DEFINITIVA', 'HASH_DIVERGENTE')),
    ).toEqual({ tipo: 'DEFINITIVA', codigo: 'HASH_DIVERGENTE' });
  });

  it('timeout é temporário', () => {
    expect(classificarErroProcessamento(new DocumentoTimeoutError())).toEqual({
      tipo: 'TEMPORARIA',
      codigo: 'TIMEOUT_PROCESSAMENTO',
    });
  });

  it('arquivo ausente e arquivo grande demais são definitivos', () => {
    expect(classificarErroProcessamento(new ArquivoNaoEncontradoError()).tipo).toBe('DEFINITIVA');
    expect(classificarErroProcessamento(new ArquivoGrandeDemaisError()).tipo).toBe('DEFINITIVA');
  });

  it.each(['InvalidPDFException', 'PasswordException', 'FormatError', 'MissingPDFException'])(
    'erro do PDF.js %s é definitivo',
    (nome) => {
      const erro = Object.assign(new Error('x'), { name: nome });

      expect(classificarErroProcessamento(erro)).toEqual({ tipo: 'DEFINITIVA', codigo: 'PDF_INVALIDO' });
    },
  );

  it('imagem corrompida (sharp) é definitiva', () => {
    expect(
      classificarErroProcessamento(new Error('Input buffer contains unsupported image format')),
    ).toEqual({ tipo: 'DEFINITIVA', codigo: 'IMAGEM_INVALIDA' });
  });

  it.each([
    new Error('ECONNRESET'),
    new Error('Falha ao baixar arquivo do armazenamento (HTTP 503).'),
    new Error('Can\'t reach database server'),
    'string solta',
    undefined,
  ])('qualquer outra falha é temporária (%p)', (erro) => {
    expect(classificarErroProcessamento(erro)).toEqual({
      tipo: 'TEMPORARIA',
      codigo: 'ERRO_TRANSITORIO',
    });
  });
});

describe('mensagemSegura', () => {
  it('devolve null sem código', () => {
    expect(mensagemSegura(null)).toBeNull();
  });

  it('traduz códigos conhecidos', () => {
    expect(mensagemSegura('PDF_INVALIDO')).toContain('PDF');
  });

  it('traduz os códigos de rejeição e de job travado', () => {
    expect(mensagemSegura('ARQUIVO_REJEITADO')).toContain('segurança');
    expect(mensagemSegura('JOB_TRAVADO')).toContain('interrompido');
  });

  it('códigos desconhecidos viram a mensagem genérica, sem vazar o código', () => {
    const mensagem = mensagemSegura('DETALHE_INTERNO_XYZ');

    expect(mensagem).toBe(mensagemSegura('ERRO_TRANSITORIO'));
    expect(mensagem).not.toContain('XYZ');
  });
});
