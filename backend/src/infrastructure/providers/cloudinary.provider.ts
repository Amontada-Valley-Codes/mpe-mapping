import { randomUUID } from 'node:crypto';

import { v2 as cloudinary } from 'cloudinary';

import type {
  DocumentStoragePort,
  PromoverQuarentenaInput,
  UploadPrivadoInput,
  UploadPrivadoOutput,
  UploadQuarentenaInput,
  UploadQuarentenaOutput,
} from '../../application/documentos/ports/document-storage.port';

export class CloudinaryProvider implements DocumentStoragePort {
  constructor(
    private readonly cloudName: string,
    private readonly apiKey: string,
    private readonly apiSecret: string,
  ) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
    });
  }

  async uploadPrivado(
    input: UploadPrivadoInput,
  ): Promise<UploadPrivadoOutput> {
    const resultado = await new Promise<{ public_id: string }>(
      (resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            resource_type: 'raw',
            type: 'authenticated',
          },
          (error, result) => {
            if (error || !result) {
              reject(error ?? new Error('Falha ao enviar arquivo.'));
              return;
            }

            resolve(result);
          },
        );

        uploadStream.end(input.buffer);
      },
    );

    return {
      storageKey: resultado.public_id,
    };
  }

  async uploadQuarentena(
    input: UploadQuarentenaInput,
  ): Promise<UploadQuarentenaOutput> {
    const storageKey = `quarantine/${randomUUID()}`;

    const resultado = await new Promise<{ public_id: string }>(
      (resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            resource_type: 'raw',
            type: 'authenticated',
            public_id: storageKey,
          },
          (error, result) => {
            if (error || !result) {
              reject(
                error ??
                  new Error(
                    'Falha ao enviar arquivo para quarentena.',
                  ),
              );
              return;
            }

            resolve(result);
          },
        );

        uploadStream.end(input.buffer);
      },
    );

    return {
      storageKey: resultado.public_id,
    };
  }

  async promoverQuarentena(
    input: PromoverQuarentenaInput,
  ): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      cloudinary.uploader.rename(
        input.storageKey,
        input.destinoStorageKey,
        {
          resource_type: 'raw',
          type: 'authenticated',
          to_type: 'authenticated',
        },
        (error) => {
          if (error) {
            reject(
              error ??
                new Error(
                  'Falha ao promover arquivo da quarentena.',
                ),
            );
            return;
          }

          resolve();
        },
      );
    });
  }
}