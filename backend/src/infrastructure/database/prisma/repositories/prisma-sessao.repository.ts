import { Inject, Injectable } from "@nestjs/common";

import type { SessaoEntity } from "../../../../domain/entities/sessao.entity";
import type {
  CriarSessaoInput,
  SessaoRepository,
} from "../../../../domain/repositories/sessao.repository";

import { PrismaService } from "../prisma.service";
import type { PrismaDatabaseClient } from "../prisma-database-client";

import { SessaoPrismaMapper } from "../mappers/sessao-prisma.mapper";

@Injectable()
export class PrismaSessaoRepository
  implements SessaoRepository
{
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async criar(
    input: CriarSessaoInput,
  ): Promise<SessaoEntity> {
    const sessao = await this.prisma.sessao.create({
      data: {
        usuarioId: input.usuarioId,
        refreshTokenHash: input.refreshTokenHash,
        expiraEm: input.expiraEm,
      },
    });

    return SessaoPrismaMapper.paraDominio(sessao);
  }

  async buscarPorId(
    id: string,
  ): Promise<SessaoEntity | null> {
    const sessao =
      await this.prisma.sessao.findUnique({
        where: { id },
      });

    return sessao
      ? SessaoPrismaMapper.paraDominio(sessao)
      : null;
  }

  async buscarPorRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<SessaoEntity | null> {
    const sessao =
      await this.prisma.sessao.findUnique({
        where: { refreshTokenHash },
      });

    return sessao
      ? SessaoPrismaMapper.paraDominio(sessao)
      : null;
  }

  async revogar(id: string): Promise<void> {
    await this.prisma.sessao.update({
      where: { id },
      data: {
        revogadaEm: new Date(),
      },
    });
  }

  async revogarTodasDoUsuario(
    usuarioId: string,
  ): Promise<void> {
    await this.prisma.sessao.updateMany({
      where: {
        usuarioId,
        revogadaEm: null,
      },
      data: {
        revogadaEm: new Date(),
      },
    });
  }
}