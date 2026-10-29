import { describe, expect, it } from '@jest/globals';

import { FakeDocumentScanner } from '../../src/testing/fakes/fake-document-scanner';

describe('ATL-0608 - DocumentScannerPort', () => {
  it('deve identificar um arquivo seguro', async () => {
    const scanner = new FakeDocumentScanner({
      seguro: true,
    });

    const resultado = await scanner.verificar(
      Buffer.from('arquivo seguro'),
    );

    expect(resultado).toEqual({
      seguro: true,
    });
  });

  it('deve identificar um arquivo suspeito', async () => {
    const scanner = new FakeDocumentScanner({
      seguro: false,
    });

    const resultado = await scanner.verificar(
      Buffer.from('arquivo suspeito'),
    );

    expect(resultado).toEqual({
      seguro: false,
    });
  });
});