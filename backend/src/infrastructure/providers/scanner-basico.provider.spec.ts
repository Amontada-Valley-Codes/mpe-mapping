import { describe, expect, it } from '@jest/globals';

import { ScannerBasicoProvider } from './scanner-basico.provider';

describe('ScannerBasicoProvider', () => {
  const scanner = new ScannerBasicoProvider();

  it('aceita PDF comum', async () => {
    const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<</Type/Catalog>>\nendobj\n%%EOF');

    await expect(scanner.verificar(pdf)).resolves.toEqual({ seguro: true });
  });

  it.each(['/JavaScript', '/JS', '/Launch', '/EmbeddedFile'])(
    'recusa PDF com %s',
    async (recurso) => {
      const pdf = Buffer.from(`%PDF-1.7\n1 0 obj\n<</S ${recurso} /X (a)>>\nendobj`);

      await expect(scanner.verificar(pdf)).resolves.toEqual({ seguro: false });
    },
  );

  it('não confunde nomes parecidos, como /JSON', async () => {
    const pdf = Buffer.from('%PDF-1.7\n<</Tipo /JSONLike>>\n%%EOF');

    await expect(scanner.verificar(pdf)).resolves.toEqual({ seguro: true });
  });

  it('aceita imagens', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    await expect(scanner.verificar(png)).resolves.toEqual({ seguro: true });
  });
});
