import { Module } from '@nestjs/common';

import { DOCUMENT_STORAGE } from '../../application/documentos/documentos.tokens';
import { DocumentoFileTypeService } from '../../application/documentos/services/documento-file-type.service';
import { loadEnv } from '../../config/env';
import { CloudinaryProvider } from '../../infrastructure/providers/cloudinary.provider';
import { DocumentosController } from './documentos.controller';

const env = loadEnv();

const cloudinaryConfigurado =
  !!env.CLOUDINARY_CLOUD_NAME &&
  !!env.CLOUDINARY_API_KEY &&
  !!env.CLOUDINARY_API_SECRET;

@Module({
  controllers: [DocumentosController],
  providers: [
    DocumentoFileTypeService,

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
  ],
  exports: [
    DocumentoFileTypeService,
    ...(cloudinaryConfigurado ? [DOCUMENT_STORAGE] : []),
  ],
})
export class DocumentosModule {}