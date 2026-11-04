import { Injectable } from '@nestjs/common';

@Injectable()
export class DocumentoRetryService {
  async executar<T>(
    operacao: () => Promise<T>,
    maxTentativas: number,
  ): Promise<T> {
    let ultimaFalha: unknown;

    for (let tentativa = 1; tentativa <= maxTentativas; tentativa += 1) {
      try {
        return await operacao();
      } catch (error) {
        ultimaFalha = error;

        if (tentativa === maxTentativas) {
          throw error;
        }
      }
    }

    throw ultimaFalha;
  }
}
