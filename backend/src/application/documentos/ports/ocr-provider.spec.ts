import { describe, expect, it } from '@jest/globals';

import {
  OcrProvider,
  OcrResult,
} from './ocr-provider';

describe('OcrProvider', () => {
  it('deve permitir uma implementação retornar texto e confiança', async () => {
    const resultadoEsperado: OcrResult = {
      texto: 'CNPJ: 11.222.333/0001-81',
      confianca: 0.97,
    };

    const provider: OcrProvider = {
      async extrair() {
        return resultadoEsperado;
      },
    };

    const resultado = await provider.extrair(
      Buffer.from('imagem-ficticia'),
    );

    expect(resultado).toEqual(resultadoEsperado);
  });
});