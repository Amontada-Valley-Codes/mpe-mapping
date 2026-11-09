import { Inject, Injectable } from '@nestjs/common';

import type { NotificacaoCadastroEntity } from '../../../../domain/entities/notificacao-cadastro.entity';
import type { TipoDecisaoCadastro } from '../../../../domain/enums';
import type {
  CriarNotificacaoCadastroInput,
  NotificacaoCadastroRepository,
} from '../../../../domain/repositories/notificacao-cadastro.repository';
import type { NotificacaoCadastro } from '../../../../generated/prisma/client';
import { executarComTratamentoPrisma } from '../prisma-error-translator';
import type { PrismaDatabaseClient } from '../prisma-database-client';
import { PrismaService } from '../prisma.service';

function paraDominio(
  notificacao: NotificacaoCadastro,
): NotificacaoCadastroEntity {
  return {
    id: notificacao.id,
    empresaId: notificacao.empresaId,
    decisaoId: notificacao.decisaoId,
    tipo: notificacao.tipo as TipoDecisaoCadastro,
    tentativas: notificacao.tentativas,
    ultimoErro: notificacao.ultimoErro,
    enviadoEm: notificacao.enviadoEm,
    criadoEm: notificacao.criadoEm,
  };
}

@Injectable()
export class PrismaNotificacaoCadastroRepository
  implements NotificacaoCadastroRepository
{
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async criar(
    input: CriarNotificacaoCadastroInput,
  ): Promise<NotificacaoCadastroEntity> {
    return executarComTratamentoPrisma(async () => {
      const notificacao = await this.prisma.notificacaoCadastro.create({
        data: {
          empresaId: input.empresaId,
          decisaoId: input.decisaoId,
          tipo: input.tipo,
        },
      });

      return paraDominio(notificacao);
    });
  }

  async listarPendentes(
    maxTentativas: number,
    limite: number,
  ): Promise<NotificacaoCadastroEntity[]> {
    const notificacoes = await this.prisma.notificacaoCadastro.findMany({
      where: { enviadoEm: null, tentativas: { lt: maxTentativas } },
      orderBy: { criadoEm: 'asc' },
      take: limite,
    });

    return notificacoes.map(paraDominio);
  }

  async listarPorEmpresa(
    empresaId: string,
  ): Promise<NotificacaoCadastroEntity[]> {
    const notificacoes = await this.prisma.notificacaoCadastro.findMany({
      where: { empresaId },
      orderBy: { criadoEm: 'asc' },
    });

    return notificacoes.map(paraDominio);
  }

  async marcarEnviada(id: string, quando: Date): Promise<void> {
    await this.prisma.notificacaoCadastro.update({
      where: { id },
      data: { enviadoEm: quando, ultimoErro: null },
    });
  }

  async registrarFalha(id: string, codigo: string): Promise<void> {
    await this.prisma.notificacaoCadastro.update({
      where: { id },
      data: { tentativas: { increment: 1 }, ultimoErro: codigo.slice(0, 80) },
    });
  }
}
