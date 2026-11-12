import { Inject, Injectable } from '@nestjs/common';

import type {
  Assinatura,
  AssinaturaRepository,
  PeriodicidadeAssinatura,
  StatusAssinatura,
} from '../../../../domain/repositories/assinatura.repository';
import type { CodigoPlano } from '../../../../domain/repositories/plano.repository';
import { PrismaService } from '../prisma.service';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

type Linha = {
  id: string;
  usuarioId: string;
  planoCodigo: CodigoPlano;
  status: StatusAssinatura;
  precoMensal: { toString(): string };
  periodicidade: PeriodicidadeAssinatura;
  mercadoPagoId: string | null;
  ativadaEm: Date | null;
  encerradaEm: Date | null;
  criadoEm: Date;
};

const selecao = {
  id: true,
  usuarioId: true,
  planoCodigo: true,
  status: true,
  precoMensal: true,
  periodicidade: true,
  mercadoPagoId: true,
  ativadaEm: true,
  encerradaEm: true,
  criadoEm: true,
} as const;

const paraAssinatura = (l: Linha): Assinatura => ({
  ...l,
  precoMensal: Number(l.precoMensal.toString()),
});

@Injectable()
export class PrismaAssinaturaRepository implements AssinaturaRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  assinante(usuarioId: string) {
    return executarComTratamentoPrisma(() =>
      this.prisma.usuario.findUnique({
        where: { id: usuarioId },
        select: { id: true, email: true, perfil: true },
      }),
    );
  }

  criar(input: {
    usuarioId: string;
    planoCodigo: CodigoPlano;
    precoMensal: number;
    periodicidade: PeriodicidadeAssinatura;
  }) {
    return executarComTratamentoPrisma(async () =>
      paraAssinatura(
        await this.prisma.assinatura.create({
          data: { ...input, precoMensal: input.precoMensal.toFixed(2) },
          select: selecao,
        }),
      ),
    );
  }

  buscar(id: string) {
    return executarComTratamentoPrisma(async () => {
      const l = await this.prisma.assinatura.findUnique({
        where: { id },
        select: selecao,
      });
      return l ? paraAssinatura(l) : null;
    });
  }

  buscarPorMercadoPagoId(mercadoPagoId: string) {
    return executarComTratamentoPrisma(async () => {
      const l = await this.prisma.assinatura.findUnique({
        where: { mercadoPagoId },
        select: selecao,
      });
      return l ? paraAssinatura(l) : null;
    });
  }

  ultimaDoUsuario(usuarioId: string) {
    return executarComTratamentoPrisma(async () => {
      const l = await this.prisma.assinatura.findFirst({
        where: { usuarioId },
        orderBy: { criadoEm: 'desc' },
        select: selecao,
      });
      return l ? paraAssinatura(l) : null;
    });
  }

  ativaDoUsuario(usuarioId: string) {
    return executarComTratamentoPrisma(async () => {
      const l = await this.prisma.assinatura.findFirst({
        where: { usuarioId, status: 'ATIVA' },
        orderBy: { criadoEm: 'desc' },
        select: selecao,
      });
      return l ? paraAssinatura(l) : null;
    });
  }

  agendarCancelamento(id: string, acessoAte: Date) {
    return executarComTratamentoPrisma(async () =>
      paraAssinatura(
        await this.prisma.assinatura.update({
          where: { id },
          data: { status: 'CANCELADA', encerradaEm: acessoAte },
          select: selecao,
        }),
      ),
    );
  }

  rebaixarVencidas(agora: Date) {
    return executarComTratamentoPrisma(async () => {
      const r = await this.prisma.usuario.updateMany({
        where: {
          perfil: 'GESTOR',
          assinaturas: {
            some: { status: 'CANCELADA', encerradaEm: { lte: agora } },
            none: { status: 'ATIVA' },
          },
        },
        data: { perfil: 'CADASTRADO' },
      });
      return r.count;
    });
  }

  async vincularMercadoPago(id: string, mercadoPagoId: string) {
    await executarComTratamentoPrisma(() =>
      this.prisma.assinatura.update({
        where: { id },
        data: { mercadoPagoId },
      }),
    );
  }

  ativar(id: string, agora: Date) {
    return executarComTratamentoPrisma(() =>
      this.prisma.$transaction(async (tx) => {
        const l = await tx.assinatura.update({
          where: { id },
          data: { status: 'ATIVA', ativadaEm: agora, encerradaEm: null },
          select: selecao,
        });
        // Só a conta grátis sobe para Gestor; admin, por exemplo, não muda.
        await tx.usuario.updateMany({
          where: { id: l.usuarioId, perfil: 'CADASTRADO' },
          data: { perfil: 'GESTOR' },
        });
        return paraAssinatura(l);
      }),
    );
  }

  encerrar(id: string, status: 'PAUSADA' | 'CANCELADA', agora: Date) {
    return executarComTratamentoPrisma(() =>
      this.prisma.$transaction(async (tx) => {
        const l = await tx.assinatura.update({
          where: { id },
          data: { status, encerradaEm: agora },
          select: selecao,
        });
        // Aviso de uma assinatura antiga não derruba quem tem outra ativa.
        const outrasAtivas = await tx.assinatura.count({
          where: { usuarioId: l.usuarioId, status: 'ATIVA', id: { not: id } },
        });
        if (outrasAtivas === 0)
          await tx.usuario.updateMany({
            where: { id: l.usuarioId, perfil: 'GESTOR' },
            data: { perfil: 'CADASTRADO' },
          });
        return paraAssinatura(l);
      }),
    );
  }
}
