import { Module } from '@nestjs/common';

import { loadEnv } from '../../config/env';
import { DOCUMENT_STORAGE } from '../../application/documentos/documentos.tokens';
import { CloudinaryProvider } from '../../infrastructure/providers/cloudinary.provider';

const env = loadEnv();

const cloudinaryConfigurado =
  !!env.CLOUDINARY_CLOUD_NAME &&
  !!env.CLOUDINARY_API_KEY &&
  !!env.CLOUDINARY_API_SECRET;

@Module({
  providers: cloudinaryConfigurado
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
    : [],
  exports: cloudinaryConfigurado ? [DOCUMENT_STORAGE] : [],
})
export class DocumentosModule {}