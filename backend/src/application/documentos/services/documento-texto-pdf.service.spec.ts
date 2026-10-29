import { describe, expect, it, jest } from '@jest/globals';

import { DocumentoTextoPdfService } from './documento-texto-pdf.service';

jest.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
  getDocument: jest.fn(),
}));

describe('DocumentoTextoPdfService', () => {
  it('deve extrair texto nativo de um PDF digital', async () => {
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

    const getDocumentMock = pdfjsLib.getDocument as jest.Mock;

    const getTextContent = jest.fn();

    getTextContent.mockImplementation(async () => ({
      items: [
        {
          str: 'Cartão CNPJ - Empresa Teste',
        },
        {
          str: 'CNPJ: 11.222.333/0001-81',
        },
      ],
    }));

    const getPage = jest.fn();

    getPage.mockImplementation(async () => ({
      getTextContent,
    }));

    getDocumentMock.mockImplementation(() => ({
      promise: Promise.resolve({
        numPages: 1,
        getPage,
      }),
    }));

    const service = new DocumentoTextoPdfService();

    const buffer = Buffer.from('pdf-ficticio');

    const resultado = await service.extrair(buffer);

    expect(resultado.quantidadePaginas).toBe(1);

    expect(resultado.paginas).toHaveLength(1);

    expect(resultado.paginas[0]).toContain(
      'Cartão CNPJ - Empresa Teste',
    );

    expect(resultado.paginas[0]).toContain(
      'CNPJ: 11.222.333/0001-81',
    );

    expect(resultado.texto).toContain(
      'Cartão CNPJ - Empresa Teste',
    );

    expect(resultado.texto).toContain(
      'CNPJ: 11.222.333/0001-81',
    );

    expect(getDocumentMock).toHaveBeenCalledWith({
      data: expect.any(Uint8Array),
      stopAtErrors: true,
    });

    expect(getPage).toHaveBeenCalledWith(1);

    expect(getTextContent).toHaveBeenCalledTimes(1);
  });
});