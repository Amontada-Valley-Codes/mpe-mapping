import { Inject, Injectable } from "@nestjs/common";

import type { AuditoriaEntity } from "../../../../domain/entities/auditoria.entity";

import {
  type AuditoriaRepository,
  type CriarAuditoriaInput,
} from "../../../../domain/repositories/auditoria.repository";

import { PrismaService } from "../prisma.service";
import type { PrismaDatabaseClient } from "../prisma-database-client";
import { executarComTratamentoPrisma } from "../prisma-error-translator";

import { AuditoriaPrismaMapper } from "../mappers/auditoria-prisma.mapper";

@Injectable()
export class PrismaAuditoriaRepository implements AuditoriaRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async criar(
    input: CriarAuditoriaInput,
  ): Promise<AuditoriaEntity> {
    return executarComTratamentoPrisma(async () => {
      const auditoria = await this.prisma.auditoria.create({
        data: {
          autorId: input.autorId ?? null,

          acao: input.acao,

          entidade: input.entidade,
          entidadeId: input.entidadeId ?? null,

          requestId: input.requestId,
          motivo: input.motivo ?? null,

          dadosAntes:
            input.dadosAntes === undefined
              ? undefined
              : (input.dadosAntes as never),

          dadosDepois:
            input.dadosDepois === undefined
              ? undefined
              : (input.dadosDepois as never),

          metadados:
            input.metadados === undefined
              ? undefined
              : (input.metadados as never),
        },
      });

      return AuditoriaPrismaMapper.paraDominio(auditoria);
    });
  }

  async listarPorEntidade(
    entidade: string,
    entidadeId: string,
  ): Promise<AuditoriaEntity[]> {
    const auditorias = await this.prisma.auditoria.findMany({
      where: {
        entidade,
        entidadeId,
      },

      orderBy: {
        criadoEm: "desc",
      },
    });

    return auditorias.map(
      AuditoriaPrismaMapper.paraDominio,
    );
  }

  async listarPorAutor(
    autorId: string,
  ): Promise<AuditoriaEntity[]> {
    const auditorias = await this.prisma.auditoria.findMany({
      where: {
        autorId,
      },

      orderBy: {
        criadoEm: "desc",
      },
    });

    return auditorias.map(
      AuditoriaPrismaMapper.paraDominio,
    );
  }

  async listarPorRequestId(
    requestId: string,
  ): Promise<AuditoriaEntity[]> {
    const auditorias = await this.prisma.auditoria.findMany({
      where: {
        requestId,
      },

      orderBy: {
        criadoEm: "desc",
      },
    });

    return auditorias.map(
      AuditoriaPrismaMapper.paraDominio,
    );
  }
}