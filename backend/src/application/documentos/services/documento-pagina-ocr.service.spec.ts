import { describe, expect, it } from '@jest/globals';

import { DocumentoPaginaOcrService } from './documento-pagina-ocr.service';

describe('DocumentoPaginaOcrService', () => {
  it('deve identificar apenas a página sem texto nativo para OCR', () => {
    const service = new DocumentoPaginaOcrService();

    const resultado = service.identificar([
      'Texto nativo da página 1',
      '',
      'Texto nativo da página 3',
    ]);

    expect(resultado).toEqual([
      {
        numeroPagina: 1,
        precisaOcr: false,
      },
      {
        numeroPagina: 2,
        precisaOcr: true,
      },
      {
        numeroPagina: 3,
        precisaOcr: false,
      },
    ]);
  });

  it('deve considerar uma página com apenas espaços como sem texto', () => {
    const service = new DocumentoPaginaOcrService();

    const resultado = service.identificar([
      '   ',
    ]);

    expect(resultado).toEqual([
      {
        numeroPagina: 1,
        precisaOcr: true,
      },
    ]);
  });
});