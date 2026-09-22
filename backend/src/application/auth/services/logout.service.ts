import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../auth.tokens';

export type LogoutInput = {
  refreshToken: string;
};

@Injectable()
export class LogoutService {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async executar(input: LogoutInput): Promise<void> {
    const refreshTokenHash = createHash('sha256')
      .update(input.refreshToken, 'utf8')
      .digest('hex');

    await this.unitOfWork.executar(async (repositorios) => {
      const sessao =
        await repositorios.sessoes.buscarPorRefreshTokenHash(refreshTokenHash);

      if (!sessao) {
        return;
      }

      if (sessao.revogadaEm) {
        return;
      }

      await repositorios.sessoes.revogar(sessao.id);
    });
  }
}
