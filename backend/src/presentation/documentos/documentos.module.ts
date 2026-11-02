import { Module } from '@nestjs/common';

import { DOCUMENT_STORAGE } from '../../application/documentos/documentos.tokens';
import { DocumentoFileTypeService } from '../../application/documentos/services/documento-file-type.service';
import { DocumentoHashService } from '../../application/documentos/services/documento-hash.service';
import { DocumentoPdfService } from '../../application/documentos/services/documento-pdf.service';
import { loadEnv } from '../../config/env';
import { ArmazenamentoNaoConfiguradoProvider } from '../../infrastructure/providers/armazenamento-nao-configurado.provider';
import { CloudinaryProvider } from '../../infrastructure/providers/cloudinary.provider';
import { AuthModule } from '../auth/auth.module';
import { DocumentosController } from './documentos.controller';
import { GerarUrlAssinadaDocumentoUseCase } from '../../application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { DocumentoTextoPdfService } from '../../application/documentos/services/documento-texto-pdf.service';
import { OCR_PROVIDER } from '../../application/documentos/documentos.tokens';
import { TesseractOcrProvider } from '../../infrastructure/providers/tesseract-ocr.provider';

const env = loadEnv();

const cloudinaryConfigurado =
  !!env.CLOUDINARY_CLOUD_NAME &&
  !!env.CLOUDINARY_API_KEY &&
  !!env.CLOUDINARY_API_SECRET;

@Module({
  imports: [AuthModule],

  controllers: [DocumentosController],

  providers: [
    DocumentoFileTypeService,
    DocumentoHashService,
    DocumentoTextoPdfService,
    TesseractOcrProvider,

    {
      provide: OCR_PROVIDER,
      useExisting: TesseractOcrProvider,
    },

    {
      provide: DocumentoPdfService,
      useFactory: () => new DocumentoPdfService(env.DOCUMENTO_PDF_MAX_PAGES),
    },

    ...(cloudinaryConfigurado
      ? [
          {
            provide: CloudinaryProvider,
            useFactory: () =>
              new CloudinaryProvider(
                env.CLOUDINARY_CLOUD_NAME!,
                env.CLOUDINARY_API_KEY!,
                env.CLOUDINARY_API_SECRET!,
              ),
          },
          {
            provide: DOCUMENT_STORAGE,
            useExisting: CloudinaryProvider,
          },
        ]
      : [
          // Sem Cloudinary a aplicação sobe; só as rotas de documento respondem 503.
          {
            provide: DOCUMENT_STORAGE,
            useClass: ArmazenamentoNaoConfiguradoProvider,
          },
        ]),

    GerarUrlAssinadaDocumentoUseCase,
  ],

  exports: [
    DocumentoFileTypeService,
    DocumentoHashService,
    DocumentoPdfService,
    DocumentoTextoPdfService,

    DOCUMENT_STORAGE,
  ],
})
export class DocumentosModule {}
