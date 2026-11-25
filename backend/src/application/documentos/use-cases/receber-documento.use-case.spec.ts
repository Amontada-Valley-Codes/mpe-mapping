import { describe, expect, it, jest } from '@jest/globals';

import { AppError } from '../../../common/errors/app-error';
import {
  Perfil,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../../domain/enums';
import { RegistroDuplicadoError } from '../../../domain/errors/persistence.errors';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import { FilaIndisponivelError } from '../errors/documento-processamento.errors';
import type { DocumentStoragePort } from '../ports/document-storage.port';
import type { FilaProcessamentoDocumentoPort } from '../ports/fila-processamento-documento.port';
import { montarJobIdDocumento } from '../processamento/job-id';
import { DocumentoHashService } from '../services/documento-hash.service';
import { DocumentoPdfService } from '../services/documento-pdf.service';
import { ReceberDocumentoUseCase } from './receber-documento.use-case';

async function criarCenario() {
  const unitOfWork = new FakeUnitOfWork();

  const usuario = await unitOfWork.usuarios.criar({
    nome: 'Maria',
    email: 'maria@empresa.com',
    emailNormalizado: 'maria@empresa.com',
    senhaHash: 'hash',
    perfil: Perfil.MPE,
    status: StatusUsuario.ATIVO,
  });

  const empresa = await unitOfWork.empresas.criar({
    usuarioId: usuario.id,
    cnpj: '11222333000181',
    razaoSocial: 'Empresa Teste LTDA',
    nomeFantasia: 'Empresa Teste',
    situacaoCadastral: 'Ativa',
    cep: '60000000',
    logradouro: 'Rua Teste',
    numero: '100',
    bairro: 'Centro',
    municipio: 'Fortaleza',
    uf: 'CE',
    statusCadastro: StatusCadastro.DOCUMENTOS_PENDENTES,
  });

  const storage: jest.Mocked<DocumentStoragePort> = {
    uploadPrivado: jest.fn(),
    uploadQuarentena: jest.fn<DocumentStoragePort['uploadQuarentena']>(),
    promoverQuarentena: jest.fn(),
    gerarUrlAssinada: jest.fn(),
    baixar: jest.fn(),
  };
  storage.uploadQuarentena.mockResolvedValue({ storageKey: 'quarantine/abc' });

  const fila = {
    enfileirar: jest.fn<FilaProcessamentoDocumentoPort['enfileirar']>(),
  };
  fila.enfileirar.mockResolvedValue(undefined);

  const pdfService = {
    validar: jest.fn<DocumentoPdfService['validar']>(),
  };
  pdfService.validar.mockResolvedValue(1);

  const useCase = new ReceberDocumentoUseCase(
    unitOfWork,
    storage,
    fila,
    new DocumentoHashService(),
    pdfService as unknown as DocumentoPdfService,
  );

  const entrada = (extra: Partial<Parameters<typeof useCase.executar>[0]> = {}) => ({
    usuarioId: usuario.id,
    tipo: TipoDocumento.CARTAO_CNPJ,
    nomeOriginal: 'cartao.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 conteudo'),
    requestId: 'req-12345678',
    ...extra,
  });

  return { unitOfWork, empresa, storage, fila, pdfService, useCase, entrada };
}

describe('ReceberDocumentoUseCase', () => {
  it('salva o documento em quarentena, registra o processamento e enfileira', async () => {
    const c = await criarCenario();

    const saida = await c.useCase.executar(c.entrada());

    expect(saida).toEqual({
      documentoId: expect.any(String),
      tipo: TipoDocumento.CARTAO_CNPJ,
      versao: 1,
      status: StatusDocumento.EM_QUARENTENA,
    });

    const documento = await c.unitOfWork.documentos.buscarPorId(saida.documentoId);
    expect(documento).toEqual(
      expect.objectContaining({
        storageKey: 'quarantine/abc',
        status: StatusDocumento.EM_QUARENTENA,
        atual: true,
        sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
    );

    expect(c.fila.enfileirar).toHaveBeenCalledWith({
      documentoId: saida.documentoId,
      versao: 1,
      requestId: 'req-12345678',
    });

    const processamento = await c.unitOfWork.processamentos.buscarPorDocumentoId(saida.documentoId);
    expect(processamento).toEqual(
      expect.objectContaining({
        jobId: montarJobIdDocumento(saida.documentoId, 1),
        versao: 1,
        enfileiradoEm: expect.any(Date),
      }),
    );
  });

  it('não faz OCR nem leitura: só valida o PDF e responde', async () => {
    const c = await criarCenario();

    await c.useCase.executar(c.entrada());

    expect(c.pdfService.validar).toHaveBeenCalledTimes(1);
    expect(c.storage.baixar).not.toHaveBeenCalled();
    expect(c.storage.promoverQuarentena).not.toHaveBeenCalled();
  });

  it('com o Redis fora do ar, o upload funciona e o processamento fica pendente (outbox)', async () => {
    const c = await criarCenario();
    c.fila.enfileirar.mockRejectedValue(new FilaIndisponivelError());

    const saida = await c.useCase.executar(c.entrada());

    expect(saida.status).toBe(StatusDocumento.EM_QUARENTENA);

    const processamento = await c.unitOfWork.processamentos.buscarPorDocumentoId(saida.documentoId);
    expect(processamento?.enfileiradoEm).toBeNull();

    const pendentes = await c.unitOfWork.processamentos.listarPendentesDeEnfileiramento(
      new Date(Date.now() + 1000),
      10,
    );
    expect(pendentes.map((p) => p.documentoId)).toEqual([saida.documentoId]);
  });

  it('um novo upload cria a versão 2 com outro job e preserva a versão 1', async () => {
    const c = await criarCenario();

    const v1 = await c.useCase.executar(c.entrada());
    const v2 = await c.useCase.executar(c.entrada({ nomeOriginal: 'cartao-2.pdf' }));

    expect(v2.versao).toBe(2);
    expect(v2.documentoId).not.toBe(v1.documentoId);

    const antigo = await c.unitOfWork.documentos.buscarPorId(v1.documentoId);
    expect(antigo).toEqual(expect.objectContaining({ atual: false, versao: 1 }));

    const jobs = c.unitOfWork.processamentos.processamentos.map((p) => p.jobId);
    expect(new Set(jobs).size).toBe(2);
  });

  it('não cria documento nem job quando o upload para a quarentena falha', async () => {
    const c = await criarCenario();
    c.storage.uploadQuarentena.mockRejectedValue(new Error('storage fora'));

    await expect(c.useCase.executar(c.entrada())).rejects.toThrow('storage fora');

    expect(c.unitOfWork.documentos.documentos).toHaveLength(0);
    expect(c.unitOfWork.processamentos.processamentos).toHaveLength(0);
    expect(c.fila.enfileirar).not.toHaveBeenCalled();
  });

  it('se a gravação falha, nenhum job é enfileirado (job só para documento persistido)', async () => {
    const c = await criarCenario();
    jest
      .spyOn(c.unitOfWork.processamentos, 'criar')
      .mockRejectedValueOnce(new Error('banco caiu'));

    await expect(c.useCase.executar(c.entrada())).rejects.toThrow('banco caiu');

    expect(c.unitOfWork.documentos.documentos).toHaveLength(0);
    expect(c.fila.enfileirar).not.toHaveBeenCalled();
  });

  it('rejeita PDF inválido com 400 antes de qualquer upload', async () => {
    const c = await criarCenario();
    c.pdfService.validar.mockRejectedValue(new Error('PDF inválido, corrompido ou protegido por senha.'));

    const erro = await c.useCase.executar(c.entrada()).catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(AppError);
    expect((erro as AppError).statusCode).toBe(400);
    expect(c.storage.uploadQuarentena).not.toHaveBeenCalled();
  });

  it('imagens não passam pela validação de PDF', async () => {
    const c = await criarCenario();

    await c.useCase.executar(c.entrada({ mimeType: 'image/png', nomeOriginal: 'a.png' }));

    expect(c.pdfService.validar).not.toHaveBeenCalled();
  });

  it('responde 409 quando dois uploads disputam a mesma versão', async () => {
    const c = await criarCenario();
    jest
      .spyOn(c.unitOfWork.documentos, 'criar')
      .mockRejectedValueOnce(new RegistroDuplicadoError());

    const erro = await c.useCase.executar(c.entrada()).catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(AppError);
    expect((erro as AppError).statusCode).toBe(409);
  });

  it('responde 404 quando o usuário não tem empresa', async () => {
    const c = await criarCenario();

    const erro = await c.useCase
      .executar(c.entrada({ usuarioId: 'sem-empresa' }))
      .catch((e: unknown) => e);

    expect((erro as AppError).statusCode).toBe(404);
    expect(c.storage.uploadQuarentena).not.toHaveBeenCalled();
  });

  describe('avanço do cadastro', () => {
    const TIPOS = [
      TipoDocumento.CARTAO_CNPJ,
      TipoDocumento.CONTRATO_SOCIAL,
      TipoDocumento.COMPROVANTE_ENDERECO,
      TipoDocumento.DOCUMENTO_SOCIO,
    ];

    it('só passa para PROCESSANDO quando o cartão CNPJ foi enviado', async () => {
      const c = await criarCenario();

      // Documentos opcionais não completam o cadastro.
      for (const tipo of TIPOS.filter((t) => t !== TipoDocumento.CARTAO_CNPJ)) {
        await c.useCase.executar(c.entrada({ tipo }));

        const parcial = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);
        expect(parcial?.statusCadastro).toBe(StatusCadastro.DOCUMENTOS_PENDENTES);
      }

      await c.useCase.executar(c.entrada({ tipo: TipoDocumento.CARTAO_CNPJ }));

      const completo = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);
      expect(completo?.statusCadastro).toBe(StatusCadastro.PROCESSANDO);
    });

    it('reenviar um documento depois de pedida a correção devolve o cadastro a PROCESSANDO', async () => {
      const c = await criarCenario();
      await c.unitOfWork.empresas.atualizarStatus(
        c.empresa.id,
        StatusCadastro.CORRECAO_NECESSARIA,
      );

      await c.useCase.executar(c.entrada({ tipo: TipoDocumento.CONTRATO_SOCIAL }));

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);
      expect(empresa?.statusCadastro).toBe(StatusCadastro.PROCESSANDO);
    });

    it('não altera um cadastro já em análise ou decidido', async () => {
      for (const status of [StatusCadastro.EM_ANALISE, StatusCadastro.APROVADO]) {
        const c = await criarCenario();
        await c.unitOfWork.empresas.atualizarStatus(c.empresa.id, status);

        await c.useCase.executar(c.entrada());

        const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);
        expect(empresa?.statusCadastro).toBe(status);
      }
    });
  });
});
