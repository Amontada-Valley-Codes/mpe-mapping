import { Inject, Injectable } from '@nestjs/common';
import type { ContaEmpresaRepository } from '../../../../domain/repositories/conta-empresa.repository';
import { PrismaService } from '../prisma.service';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

@Injectable()
export class PrismaContaEmpresaRepository implements ContaEmpresaRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  listarEtiquetas(usuarioId: string) {
    return executarComTratamentoPrisma(async () =>
      (
        await this.prisma.etiquetaEmpresa.findMany({
          where: { usuarioId },
          orderBy: { criadoEm: 'asc' },
          select: { etiqueta: true },
        })
      ).map((r) => r.etiqueta),
    );
  }

  async substituirEtiquetas(usuarioId: string, etiquetas: string[]) {
    await executarComTratamentoPrisma(() =>
      this.prisma.$transaction([
        this.prisma.etiquetaEmpresa.deleteMany({ where: { usuarioId } }),
        this.prisma.etiquetaEmpresa.createMany({
          data: etiquetas.map((etiqueta) => ({ usuarioId, etiqueta })),
        }),
      ]),
    );
  }
}
