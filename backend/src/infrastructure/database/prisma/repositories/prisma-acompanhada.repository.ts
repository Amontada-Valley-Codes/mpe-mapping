import { Inject, Injectable } from '@nestjs/common';

import type { OportunidadeAcompanhadaEntity } from '../../../../domain/entities/alerta.entity';
import type { AcompanhadaRepository } from '../../../../domain/repositories/acompanhada.repository';

import { AlertaPrismaMapper } from '../mappers/alerta-prisma.mapper';
import { PrismaService } from '../prisma.service';
import type { PrismaDatabaseClient } from '../prisma-database-client';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

@Injectable()
export class PrismaAcompanhadaRepository implements AcompanhadaRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async adicionar(
    empresaId: string,
    numeroControlePncp: string,
  ): Promise<OportunidadeAcompanhadaEntity> {
    return executarComTratamentoPrisma(async () => {
      const acompanhada = await this.prisma.oportunidadeAcompanhada.upsert({
        where: {
          empresaId_numeroControlePncp: { empresaId, numeroControlePncp },
        },
        create: { empresaId, numeroControlePncp },
        update: {},
      });

      return AlertaPrismaMapper.acompanhadaParaDominio(acompanhada);
    });
  }

  async remover(empresaId: string, numeroControlePncp: string): Promise<void> {
    await this.prisma.oportunidadeAcompanhada.deleteMany({
      where: { empresaId, numeroControlePncp },
    });
  }

  async listarNumerosPorEmpresa(empresaId: string): Promise<string[]> {
    const acompanhadas = await this.prisma.oportunidadeAcompanhada.findMany({
      where: { empresaId },
      select: { numeroControlePncp: true },
      orderBy: { criadoEm: 'desc' },
    });

    return acompanhadas.map((item) => item.numeroControlePncp);
  }

  async listarPorEmpresas(
    empresaIds: string[],
  ): Promise<OportunidadeAcompanhadaEntity[]> {
    if (empresaIds.length === 0) {
      return [];
    }

    const acompanhadas = await this.prisma.oportunidadeAcompanhada.findMany({
      where: { empresaId: { in: empresaIds } },
      orderBy: { criadoEm: 'desc' },
    });

    return acompanhadas.map((item) =>
      AlertaPrismaMapper.acompanhadaParaDominio(item),
    );
  }
}
