import { Injectable } from '@nestjs/common';

export const MENSAGEM_TIMEOUT_DOCUMENTO =
  'Processamento do documento excedeu o tempo limite';

/** Tipado para o worker reconhecer timeout sem comparar texto. */
export class DocumentoTimeoutError extends Error {
  constructor() {
    super(MENSAGEM_TIMEOUT_DOCUMENTO);
    this.name = 'DocumentoTimeoutError';
  }
}

@Injectable()
export class DocumentoTimeoutService {
  async executar<T>(
    promise: Promise<T>,
    timeoutMs: number,
  ): Promise<T> {
    let timer: NodeJS.Timeout | undefined;

    try {
      return await Promise.race([
        promise,
        new Promise<T>((_, reject) => {
          timer = setTimeout(() => {
            reject(new DocumentoTimeoutError());
          }, timeoutMs);
        }),
      ]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }
}
