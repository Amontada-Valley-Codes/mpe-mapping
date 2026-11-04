import { Test, TestingModule } from '@nestjs/testing';

import { OCR_PROVIDER } from '../../application/documentos/documentos.tokens';
import { TesseractOcrProvider } from '../../infrastructure/providers/tesseract-ocr.provider';
import { DocumentosModule } from './documentos.module';

describe('DocumentosModule', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [DocumentosModule],
    }).compile();
  });

  it('deve inicializar o módulo corretamente', () => {
    expect(module).toBeDefined();
  });

  it('deve disponibilizar o provider de OCR', () => {
    const provider = module.get<TesseractOcrProvider>(OCR_PROVIDER);

    expect(provider).toBeInstanceOf(TesseractOcrProvider);
  });
});
