import { BadRequestException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

import { DocumentoFileTypeService } from '../../application/documentos/services/documento-file-type.service';
import { DocumentosController } from './documentos.controller';
import { GerarUrlAssinadaDocumentoUseCase } from '../../application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { jest } from '@jest/globals';

describe('DocumentosController', () => {
    let controller: DocumentosController;

    beforeEach(() => {
        const documentoFileTypeService = new DocumentoFileTypeService();

        const gerarUrlAssinadaDocumentoUseCase = {
            executar: jest.fn(),
        } as unknown as GerarUrlAssinadaDocumentoUseCase;

        controller = new DocumentosController(
            documentoFileTypeService,
            gerarUrlAssinadaDocumentoUseCase,
        );
    });

    it('deve rejeitar um tipo de documento inválido', async () => {
        const request = {} as FastifyRequest;

        await expect(
            controller.enviar('TIPO_INVENTADO', request),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('deve aceitar um tipo de documento válido', async () => {
        const pdf = Buffer.from(
            '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF',
            'utf8',
        );

        const request = {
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

        await expect(
            controller.enviar('CARTAO_CNPJ', request),
        ).resolves.toEqual({
            tipo: 'CARTAO_CNPJ',
            mimeType: 'application/pdf',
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
    });
});