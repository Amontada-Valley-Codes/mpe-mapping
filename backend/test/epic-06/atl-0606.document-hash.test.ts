import { createHash } from 'node:crypto';

import { DocumentoHashService } from '../../src/application/documentos/services/documento-hash.service';

describe('ATL-0606 — Cálculo de SHA-256', () => {
  let service: DocumentoHashService;

  beforeEach(() => {
    service = new DocumentoHashService();
  });

  it('deve calcular o SHA-256 corretamente para um conteúdo conhecido', () => {
    const buffer = Buffer.from('Atlas', 'utf8');

    const esperado = createHash('sha256')
      .update(buffer)
      .digest('hex');

    expect(service.calcularSha256(buffer)).toBe(esperado);
  });

  it('deve gerar o mesmo hash para o mesmo conteúdo', () => {
    const primeiro = Buffer.from('documento de teste', 'utf8');
    const segundo = Buffer.from('documento de teste', 'utf8');

    expect(service.calcularSha256(primeiro)).toBe(
      service.calcularSha256(segundo),
    );
  });

  it('deve gerar hashes diferentes para conteúdos diferentes', () => {
    const primeiro = Buffer.from('documento A', 'utf8');
    const segundo = Buffer.from('documento B', 'utf8');

    expect(service.calcularSha256(primeiro)).not.toBe(
      service.calcularSha256(segundo),
    );
  });

  it('deve calcular o hash de um buffer vazio', () => {
    const buffer = Buffer.alloc(0);

    const esperado = createHash('sha256')
      .update(buffer)
      .digest('hex');

    expect(service.calcularSha256(buffer)).toBe(esperado);
  });
});