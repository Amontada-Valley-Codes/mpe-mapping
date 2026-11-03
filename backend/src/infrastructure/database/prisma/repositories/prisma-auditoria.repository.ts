import { Inject, Injectable } from '@nestjs/common';

import type { AuditoriaEntity } from '../../../../domain/entities/auditoria.entity';

import {
  type AuditoriaRepository,
  type CriarAuditoriaInput,
  type ListarAuditoriasInput,
  type PaginaAuditoria,
} from '../../../../domain/repositories/auditoria.repository';

import { PrismaService } from '../prisma.service';

import type {
  PrismaDatabaseClient,
} from '../prisma-database-client';

import {
  executarComTratamentoPrisma,
} from '../prisma-error-translator';

import {
  AuditoriaPrismaMapper,
} from '../mappers/auditoria-prisma.mapper';

@Injectable()
export class PrismaAuditoriaRepository
  implements AuditoriaRepository
{
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async registrar(
    input: CriarAuditoriaInput,
  ): Promise<AuditoriaEntity> {
    return executarComTratamentoPrisma(
      async () => {
        const auditoria =
          await this.prisma.auditoria.create({
            data: {
              autorId:
                input.autorId ?? null,

              acao:
                input.acao,

              entidade:
                input.entidade,

              entidadeId:
                input.entidadeId ?? null,

              requestId:
                input.requestId,

              motivo:
                input.motivo ?? null,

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

        return AuditoriaPrismaMapper
          .paraDominio(auditoria);
      },
    );
  }

  async listar(
    input: ListarAuditoriasInput,
  ): Promise<PaginaAuditoria> {
    const pagina =
      Math.max(input.pagina, 1);

    const limite =
      Math.min(
        Math.max(input.limite, 1),
        100,
      );

    const where = {
      ...(input.alvos
        ? {
            OR: input.alvos.map((alvo) => ({
              entidade: alvo.entidade,
              entidadeId: { in: alvo.entidadeIds },
            })),
          }
        : {}),

      ...(input.entidade
        ? {
            entidade:
              input.entidade,
          }
        : {}),

      ...(input.entidadeId
        ? {
            entidadeId:
              input.entidadeId,
          }
        : {}),

      ...(input.autorId
        ? {
            autorId:
              input.autorId,
          }
        : {}),

      ...(input.requestId
        ? {
            requestId:
              input.requestId,
          }
        : {}),
    };

    const [auditorias, total] =
      await Promise.all([
        this.prisma.auditoria.findMany({
          where,

          orderBy: {
            criadoEm: 'desc',
          },

          skip:
            (pagina - 1) *
            limite,

          take: limite,
        }),

        this.prisma.auditoria.count({
          where,
        }),
      ]);

    return {
      itens:
        auditorias.map(
          AuditoriaPrismaMapper
            .paraDominio,
        ),

      pagina,
      limite,
      total,

      totalPaginas:
        Math.ceil(
          total / limite,
        ),
    };
  }
}