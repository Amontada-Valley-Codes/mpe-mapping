import { DocumentoLegibilidadeService } from './documento-legibilidade.service';

describe('DocumentoLegibilidadeService', () => {
  it('deve considerar ilegível quando não houver texto', () => {
    const service = new DocumentoLegibilidadeService();

    expect(service.ehIlegivel('')).toBe(true);
    expect(service.ehIlegivel('   ')).toBe(true);
  });

  it('deve considerar legível quando houver texto', () => {
    const service = new DocumentoLegibilidadeService();

    expect(service.ehIlegivel('Documento lido')).toBe(false);
  });
});
