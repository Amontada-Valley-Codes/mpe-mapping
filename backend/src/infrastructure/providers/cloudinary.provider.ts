import { randomUUID } from 'node:crypto';

import { v2 as cloudinary } from 'cloudinary';

import {
  ArquivoGrandeDemaisError,
  ArquivoNaoEncontradoError,
} from '../../application/documentos/errors/documento-processamento.errors';
import type {
  BaixarArquivoInput,
  DocumentStoragePort,
  GerarUrlAssinadaInput,
  GerarUrlAssinadaOutput,
  PromoverQuarentenaInput,
  UploadPrivadoInput,
  UploadPrivadoOutput,
  UploadQuarentenaInput,
  UploadQuarentenaOutput,
} from '../../application/documentos/ports/document-storage.port';

const MIME_PARA_FORMATO = new Map([
  ['application/pdf', 'pdf'],
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
]);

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

  async baixar(input: BaixarArquivoInput): Promise<Buffer> {
    // A URL assinada é usada só aqui dentro, com validade curta, e nunca sai
    // do processo (não é registrada em log nem devolvida a ninguém).
    const { url } = await this.gerarUrlAssinada({
      storageKey: input.storageKey,
      mimeType: input.mimeType,
      expiresInSeconds: 60,
    });

    const resposta = await fetch(url);

    if (resposta.status === 404) {
      throw new ArquivoNaoEncontradoError();
    }

    if (!resposta.ok || !resposta.body) {
      throw new Error(
        `Falha ao baixar arquivo do armazenamento (HTTP ${resposta.status}).`,
      );
    }

    const declarado = Number(resposta.headers.get('content-length'));

    if (declarado > input.tamanhoMaximoBytes) {
      await resposta.body.cancel();
      throw new ArquivoGrandeDemaisError();
    }

    // Lê em partes e para ao estourar o limite, em vez de carregar tudo.
    const partes: Buffer[] = [];
    let total = 0;

    for await (const parte of resposta.body as unknown as AsyncIterable<Uint8Array>) {
      total += parte.byteLength;

      if (total > input.tamanhoMaximoBytes) {
        throw new ArquivoGrandeDemaisError();
      }

      partes.push(Buffer.from(parte));
    }

    return Buffer.concat(partes, total);
  }

  async gerarUrlAssinada(
    input: GerarUrlAssinadaInput,
  ): Promise<GerarUrlAssinadaOutput> {
    const formato = MIME_PARA_FORMATO.get(input.mimeType);

    if (!formato) {
      throw new Error(
        `MIME type não suportado para URL assinada: ${input.mimeType}`,
      );
    }

    const expiresAt =
      Math.floor(Date.now() / 1000) + input.expiresInSeconds;

    const url = cloudinary.utils.private_download_url(
      input.storageKey,
      formato,
      {
        resource_type: 'raw',
        type: 'authenticated',
        expires_at: expiresAt,
      },
    );

    return {
      url,
    };
  }
}