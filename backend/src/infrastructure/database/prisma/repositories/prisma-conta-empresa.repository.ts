import { Inject, Injectable } from '@nestjs/common';
import type {
  ContaEmpresaRepository,
  PreferenciaAlerta,
} from '../../../../domain/repositories/conta-empresa.repository';
import { PrismaService } from '../prisma.service';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

@Injectable()
export class PrismaContaEmpresaRepository implements ContaEmpresaRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  listarAcompanhadas(usuarioId: string) {
    return executarComTratamentoPrisma(async () =>
      (
        await this.prisma.oportunidadeAcompanhada.findMany({
          where: { usuarioId },
          orderBy: { criadoEm: 'desc' },
          select: { oportunidadeId: true },
        })
      ).map((r) => r.oportunidadeId),
    );
  }

  async acompanhar(usuarioId: string, oportunidadeId: string) {
    await executarComTratamentoPrisma(() =>
      this.prisma.oportunidadeAcompanhada.upsert({
        where: {
          usuarioId_oportunidadeId: { usuarioId, oportunidadeId },
        },
        create: { usuarioId, oportunidadeId },
        update: {},
      }),
    );
  }

  async deixarDeAcompanhar(usuarioId: string, oportunidadeId: string) {
    await executarComTratamentoPrisma(() =>
      this.prisma.oportunidadeAcompanhada.deleteMany({
        where: { usuarioId, oportunidadeId },
      }),
    );
  }

  async importarAcompanhadas(usuarioId: string, ids: string[]) {
    if (!ids.length) return;
    await executarComTratamentoPrisma(() =>
      this.prisma.oportunidadeAcompanhada.createMany({
        data: ids.map((oportunidadeId) => ({ usuarioId, oportunidadeId })),
        skipDuplicates: true,
      }),
    );
  }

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

  buscarPreferenciaAlerta(usuarioId: string) {
    return executarComTratamentoPrisma(() =>
      this.prisma.preferenciaAlerta.findUnique({
        where: { usuarioId },
        select: { frequencia: true, aviso3Dias: true, aviso1Dia: true },
      }),
    );
  }

  async salvarPreferenciaAlerta(
    usuarioId: string,
    preferencia: PreferenciaAlerta,
  ) {
    await executarComTratamentoPrisma(() =>
      this.prisma.preferenciaAlerta.upsert({
        where: { usuarioId },
        create: { usuarioId, ...preferencia },
        update: preferencia,
      }),
    );
  }
}
