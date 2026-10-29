import { describe, expect, it, jest } from '@jest/globals';

import { DocumentoRenderizadorPdfService } from './documento-renderizador-pdf.service';

const mockToBuffer = jest.fn();

jest.mock('canvas', () => ({
    createCanvas: jest.fn(() => ({
        width: 1600,
        height: 2200,
        getContext: jest.fn(() => ({})),
        toBuffer: mockToBuffer,
    })),
}));

jest.mock('sharp', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        png: jest.fn().mockReturnThis(),
        toBuffer: jest.fn(async () => Buffer.from('imagem-processada')),
    })),
}));

jest.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
    getDocument: jest.fn(),
}));

describe('DocumentoRenderizadorPdfService', () => {
    it('deve renderizar uma página do PDF como imagem PNG', async () => {
        const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

        const getDocumentMock = pdfjsLib.getDocument as jest.Mock;

        const render = jest.fn<
            (...args: unknown[]) => Promise<{
                promise: Promise<void>;
            }>
        >(async () => ({
            promise: Promise.resolve(),
        }));

        const getViewport = jest.fn<
            (...args: unknown[]) => {
                width: number;
                height: number;
            }
        >(() => ({
            width: 800,
            height: 1100,
        }));

        const getPage = jest.fn<
            (...args: unknown[]) => Promise<{
                getViewport: typeof getViewport;
                render: typeof render;
            }>
        >(async () => ({
            getViewport,
            render,
        }));

        getDocumentMock.mockImplementation(() => ({
            promise: Promise.resolve({
                numPages: 2,
                getPage,
            }),
        }));

        mockToBuffer.mockReturnValue(Buffer.from('imagem-png'));

        const service = new DocumentoRenderizadorPdfService();

        const resultado = await service.renderizar(
            Buffer.from('pdf-ficticio'),
            2,
        );

        expect(resultado.numeroPagina).toBe(2);
        expect(resultado.buffer).toEqual(
            Buffer.from('imagem-processada'),
        );
        expect(resultado.largura).toBe(1600);
        expect(resultado.altura).toBe(2200);

        expect(getDocumentMock).toHaveBeenCalledWith({
            data: expect.any(Uint8Array),
            stopAtErrors: true,
        });

        expect(getPage).toHaveBeenCalledWith(2);

        expect(getViewport).toHaveBeenCalledWith({
            scale: 2,
        });

        expect(render).toHaveBeenCalledWith({
            canvas: null,
            canvasContext: expect.anything(),
            viewport: {
                width: 800,
                height: 1100,
            },
        });
    });
});