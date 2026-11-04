import { DocumentoConfiancaService } from './documento-confianca.service';

describe('DocumentoConfiancaService', () => {
  it('deve manter a confiança associada à página', () => {
    const service = new DocumentoConfiancaService();

    const resultado = service.montar([
      {
        numeroPagina: 1,
        confianca: 0.98,
      },
      {
        numeroPagina: 2,
        confianca: 0.61,
      },
    ]);

    expect(resultado).toEqual([
      {
        numeroPagina: 1,
        confianca: 0.98,
      },
      {
        numeroPagina: 2,
        confianca: 0.61,
      },
    ]);
  });
});
