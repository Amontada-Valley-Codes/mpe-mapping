import { BadRequestException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

import { DocumentoFileTypeService } from '../../application/documentos/services/documento-file-type.service';
import { DocumentosController } from './documentos.controller';
import { GerarUrlAssinadaDocumentoUseCase } from '../../application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { jest } from '@jest/globals';
import { ConsultarProcessamentoDocumentoUseCase } from '../../application/documentos/use-cases/consultar-processamento-documento.use-case';
import { ReceberDocumentoUseCase } from '../../application/documentos/use-cases/receber-documento.use-case';

describe('DocumentosController', () => {
    let controller: DocumentosController;
    let receberDocumentoUseCase: { executar: jest.Mock<(input: unknown) => Promise<unknown>> };

  beforeEach(() => {
    const documentoFileTypeService = new DocumentoFileTypeService();

    const gerarUrlAssinadaDocumentoUseCase = {
      executar: jest.fn(),
    } as unknown as GerarUrlAssinadaDocumentoUseCase;

        receberDocumentoUseCase = {
            executar: jest.fn<(input: unknown) => Promise<unknown>>(),
        };

        controller = new DocumentosController(
            documentoFileTypeService,
            gerarUrlAssinadaDocumentoUseCase,
            receberDocumentoUseCase as unknown as ReceberDocumentoUseCase,
            { executar: jest.fn() } as unknown as ConsultarProcessamentoDocumentoUseCase,
        );
    });
  });

  it('deve rejeitar arquivo com extensão falsa', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    );

    const request = {
      isMultipart: () => true,
      parts: async function* () {
        yield {
          type: 'file',
          filename: 'documento.pdf',
          mimetype: 'application/pdf',
          toBuffer: async () => png,
        };
      },
    } as unknown as FastifyRequest;

    it('deve aceitar um tipo de documento válido', async () => {
        const pdf = Buffer.from(
            '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF',
            'utf8',
        );

        const request = {
            id: 'req-12345678',
            user: { id: 'usuario-1' },
            isMultipart: () => true,
            parts: async function* () {
                yield {
                    type: 'file',
                    filename: 'documento.pdf',
                    mimetype: 'application/pdf',
                    toBuffer: async () => pdf,
                };
            },
        } as unknown as FastifyRequest;

        const saida = {
            documentoId: 'doc-1',
            tipo: 'CARTAO_CNPJ',
            versao: 1,
            status: 'EM_QUARENTENA',
        };

        receberDocumentoUseCase.executar.mockResolvedValue(saida);

        await expect(
            controller.enviar('CARTAO_CNPJ', request),
        ).resolves.toEqual(saida);

        expect(receberDocumentoUseCase.executar).toHaveBeenCalledWith({
            usuarioId: 'usuario-1',
            tipo: 'CARTAO_CNPJ',
            nomeOriginal: 'documento.pdf',
            mimeType: 'application/pdf',
            buffer: pdf,
            requestId: 'req-12345678',
        });
    });

    it('deve rejeitar arquivo com extensão falsa', async () => {
        const png = Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            'base64',
        );

        const request = {
            isMultipart: () => true,
            parts: async function* () {
                yield {
                    type: 'file',
                    filename: 'documento.pdf',
                    mimetype: 'application/pdf',
                    toBuffer: async () => png,
                };
            },
        } as unknown as FastifyRequest;

        await expect(
            controller.enviar('CARTAO_CNPJ', request),
        ).rejects.toThrow(
            'Tipo de arquivo não corresponde à extensão.',
        );

        expect(receberDocumentoUseCase.executar).not.toHaveBeenCalled();
    });

    it('arquivo inválido vira erro 400 com código ARQUIVO_INVALIDO', async () => {
        const request = {
            isMultipart: () => true,
            parts: async function* () {
                yield {
                    type: 'file',
                    filename: 'script.pdf',
                    toBuffer: async () => Buffer.from('nao e um pdf'),
                };
            },
        } as unknown as FastifyRequest;

        await expect(
            controller.enviar('CARTAO_CNPJ', request),
        ).rejects.toMatchObject({
            statusCode: 400,
            code: 'ARQUIVO_INVALIDO',
        });
    });

    it('deve exigir um arquivo no multipart', async () => {
        const request = {
            isMultipart: () => true,
            parts: async function* () {
                yield { type: 'field' };
            },
        } as unknown as FastifyRequest;

        await expect(
            controller.enviar('CARTAO_CNPJ', request),
        ).rejects.toBeInstanceOf(BadRequestException);
    });
});
