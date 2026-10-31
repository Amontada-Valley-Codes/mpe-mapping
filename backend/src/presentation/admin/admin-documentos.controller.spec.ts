import type { FastifyRequest } from 'fastify';
import { jest } from '@jest/globals';

import { GerarUrlAssinadaDocumentoUseCase } from '../../application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { AdminDocumentosController } from './admin-documentos.controller';

describe('AdminDocumentosController', () => {
    let controller: AdminDocumentosController;
    let gerarUrlAssinadaDocumentoUseCase: {
        executar: jest.Mock<(input: unknown) => Promise<unknown>>;
    };

    beforeEach(() => {
        gerarUrlAssinadaDocumentoUseCase = {
            executar: jest.fn<(input: unknown) => Promise<unknown>>(),
        };

        controller = new AdminDocumentosController(
            gerarUrlAssinadaDocumentoUseCase as unknown as GerarUrlAssinadaDocumentoUseCase,
        );
    });

    it('deve gerar URL temporária para visualização do documento', async () => {
        const request = {
            id: 'request-123',
            user: { id: 'admin-1' },
        } as FastifyRequest;

        const resposta = {
            url: 'https://exemplo.com/documento-assinado',
            expiraEmSegundos: 120,
        };

        gerarUrlAssinadaDocumentoUseCase.executar.mockResolvedValue(resposta);

        await expect(
            controller.gerarUrl('documento-1', request),
        ).resolves.toEqual(resposta);

        expect(
            gerarUrlAssinadaDocumentoUseCase.executar,
        ).toHaveBeenCalledWith({
            documentoId: 'documento-1',
            usuarioId: 'admin-1',
            requestId: 'request-123',
        });
    });

    it('não deve expor o storageKey na resposta', async () => {
        const request = {
            id: 'request-123',
            user: { id: 'admin-1' },
        } as FastifyRequest;

        gerarUrlAssinadaDocumentoUseCase.executar.mockResolvedValue({
            url: 'https://exemplo.com/documento-assinado',
            expiraEmSegundos: 120,
        });

        const resultado = await controller.gerarUrl(
            'documento-1',
            request,
        );

        expect(resultado).not.toHaveProperty('storageKey');
    });
});