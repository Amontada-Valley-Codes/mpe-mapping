import { Injectable } from '@nestjs/common';
import { createWorker } from 'tesseract.js';

import {
  OcrProvider,
  OcrResult,
} from '../../application/documentos/ports/ocr-provider';

@Injectable()
export class TesseractOcrProvider implements OcrProvider {
  async extrair(
    imagem: Buffer,
    idioma = 'por',
  ): Promise<OcrResult> {
    const worker = await createWorker(idioma);

    try {
      const resultado = await worker.recognize(imagem);

      return {
        texto: resultado.data.text.trim(),
        confianca: resultado.data.confidence / 100,
      };
    } finally {
      await worker.terminate();
    }
  }
}