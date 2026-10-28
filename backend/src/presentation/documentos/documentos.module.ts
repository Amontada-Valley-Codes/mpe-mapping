import { Module } from '@nestjs/common';

import { UNIT_OF_WORK } from '../../application/auth/auth.tokens';
import { DOCUMENT_STORAGE } from '../../application/documentos/documentos.tokens';
import { EnviarDocumentoParaQuarentenaUseCase } from '../../application/documentos/use-cases/enviar-documento-para-quarentena.use-case';
import { DocumentoFileTypeService } from '../../application/documentos/services/documento-file-type.service';
import { DocumentoHashService } from '../../application/documentos/services/documento-hash.service';
import { DocumentoPdfService } from '../../application/documentos/services/documento-pdf.service';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { loadEnv } from '../../config/env';
import { CloudinaryProvider } from '../../infrastructure/providers/cloudinary.provider';
import { DocumentosController } from './documentos.controller';
import { AuthModule } from '../auth/auth.module';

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

    {
      provide: DocumentoPdfService,
      useFactory: () =>
        new DocumentoPdfService(env.DOCUMENTO_PDF_MAX_PAGES),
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
      : []),

    ...(cloudinaryConfigurado
      ? [
          {
            provide: EnviarDocumentoParaQuarentenaUseCase,
            useFactory: (
              unitOfWork: UnitOfWork,
              documentStorage: CloudinaryProvider,
              documentoHashService: DocumentoHashService,
            ) =>
              new EnviarDocumentoParaQuarentenaUseCase(
                unitOfWork,
                documentStorage,
                documentoHashService,
              ),
            inject: [
              UNIT_OF_WORK,
              DOCUMENT_STORAGE,
              DocumentoHashService,
            ],
          },
        ]
      : []),
  ],

  exports: [
    DocumentoFileTypeService,
    DocumentoHashService,
    DocumentoPdfService,

    ...(cloudinaryConfigurado
      ? [EnviarDocumentoParaQuarentenaUseCase]
      : []),

    ...(cloudinaryConfigurado ? [DOCUMENT_STORAGE] : []),
  ],
})
export class DocumentosModule {}