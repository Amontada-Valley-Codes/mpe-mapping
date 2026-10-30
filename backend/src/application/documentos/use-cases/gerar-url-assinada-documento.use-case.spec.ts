import { describe, expect, it, jest } from '@jest/globals';

import {
  AuditAction,
  AuditResource,
} from '../../../domain/audit/audit-event';
import {
  TipoDocumento,
  StatusCadastro,
} from '../../../domain/enums';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import type { DocumentStoragePort } from '../ports/document-storage.port';
import { GerarUrlAssinadaDocumentoUseCase } from './gerar-url-assinada-documento.use-case';

jest.mock('../../../config/env', () => ({
  loadEnv: jest.fn(() => ({
    DOCUMENT_SIGNED_URL_EXPIRES_IN_SECONDS: 120,
  })),
}));

describe('GerarUrlAssinadaDocumentoUseCase', () => {
  it('deve gerar URL assinada e registrar auditoria de visualização', async () => {
    const unitOfWork = new FakeUnitOfWork();

    const documentStorage: jest.Mocked<DocumentStoragePort> = {
      uploadPrivado: jest.fn(),
      uploadQuarentena: jest.fn(),
      promoverQuarentena: jest.fn(),
      gerarUrlAssinada: jest.fn(),
      baixar: jest.fn(),
    };

    documentStorage.gerarUrlAssinada.mockResolvedValue({
      url: 'https://exemplo.com/documento-assinado',
    });

    const empresa = await unitOfWork.empresas.criar({
      usuarioId: 'usuario-teste',
      cnpj: '12345678000199',
      razaoSocial: 'Empresa de teste',
      nomeFantasia: 'Teste',
      statusCadastro: StatusCadastro.RASCUNHO,
    });

    const documento = await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.CARTAO_CNPJ,
      storageKey: 'documentos/cartao-cnpj-teste',
      nomeOriginal: 'cartao-cnpj.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'a'.repeat(64),
      versao: 1,
      atual: true,
    });

    const useCase = new GerarUrlAssinadaDocumentoUseCase(
      unitOfWork,
      documentStorage,
    );

    const resultado = await useCase.executar({
      documentoId: documento.id,
      usuarioId: 'usuario-teste',
      requestId: 'request-teste',
    });

    expect(resultado).toEqual({
      url: 'https://exemplo.com/documento-assinado',
      expiraEmSegundos: 120,
    });

    expect(documentStorage.gerarUrlAssinada).toHaveBeenCalledWith({
      storageKey: documento.storageKey,
      mimeType: documento.mimeType,
      expiresInSeconds: 120,
    });

    expect(unitOfWork.auditorias.auditorias).toHaveLength(1);

    expect(unitOfWork.auditorias.auditorias[0]).toMatchObject({
      autorId: 'usuario-teste',
      acao: AuditAction.DOCUMENTO_VISUALIZADO,
      entidade: AuditResource.DOCUMENTO,
      entidadeId: documento.id,
      requestId: 'request-teste',
    });
  });

  it('deve rejeitar quando o documento não existe', async () => {
    const unitOfWork = new FakeUnitOfWork();

    const documentStorage: jest.Mocked<DocumentStoragePort> = {
      uploadPrivado: jest.fn(),
      uploadQuarentena: jest.fn(),
      promoverQuarentena: jest.fn(),
      gerarUrlAssinada: jest.fn(),
      baixar: jest.fn(),
    };

    const useCase = new GerarUrlAssinadaDocumentoUseCase(
      unitOfWork,
      documentStorage,
    );

    await expect(
      useCase.executar({
        documentoId: 'documento-inexistente',
        usuarioId: 'usuario-teste',
        requestId: 'request-teste',
      }),
    ).rejects.toThrow('Documento não encontrado.');

    expect(documentStorage.gerarUrlAssinada).not.toHaveBeenCalled();
    expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
  });
});