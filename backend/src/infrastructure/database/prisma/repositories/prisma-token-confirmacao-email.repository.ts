import { Inject, Injectable } from '@nestjs/common';

import type { TokenConfirmacaoEmailEntity } from '../../../../domain/entities/token-confirmacao-email.entity';
import type {
  CriarTokenConfirmacaoEmailInput,
  TokenConfirmacaoEmailRepository,
} from '../../../../domain/repositories/token-confirmacao-email.repository';

import { PrismaService } from '../prisma.service';
import type { PrismaDatabaseClient } from '../prisma-database-client';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

@Injectable()
export class PrismaTokenConfirmacaoEmailRepository
  implements TokenConfirmacaoEmailRepository
{
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async criar(
    input: CriarTokenConfirmacaoEmailInput,
  ): Promise<TokenConfirmacaoEmailEntity> {
    return executarComTratamentoPrisma(() =>
      this.prisma.tokenConfirmacaoEmail.create({
        data: {
          usuarioId: input.usuarioId,
          tokenHash: input.tokenHash,
          expiraEm: input.expiraEm,
        },
      }),
    );
  }

  async buscarPorHash(
    tokenHash: string,
  ): Promise<TokenConfirmacaoEmailEntity | null> {
    return this.prisma.tokenConfirmacaoEmail.findUnique({
      where: { tokenHash },
    });
  }

  async marcarComoUsado(id: string, em: Date): Promise<boolean> {
    const resultado = await this.prisma.tokenConfirmacaoEmail.updateMany({
      where: { id, usadoEm: null },
      data: { usadoEm: em },
    });

    return resultado.count === 1;
  }
}