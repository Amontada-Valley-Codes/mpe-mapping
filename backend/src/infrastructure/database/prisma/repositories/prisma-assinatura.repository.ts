import { Inject, Injectable } from '@nestjs/common';

import type {
  Assinatura,
  AssinaturaRepository,
  DadosDoStripe,
  PeriodicidadeAssinatura,
  ListarAssinaturasAdminInput,
  PaginaAssinaturasAdmin,
  StatusAssinatura,
} from '../../../../domain/repositories/assinatura.repository';
import type { CodigoPlano } from '../../../../domain/repositories/plano.repository';
import { PrismaService } from '../prisma.service';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

type Linha = Omit<Assinatura, 'precoMensal'> & {
  precoMensal: { toString(): string };
};

const selecao = {
  id: true,
  usuarioId: true,
  planoCodigo: true,
  status: true,
  precoMensal: true,
  periodicidade: true,
  stripeSubscriptionId: true,
  statusStripe: true,
  fimDoPeriodo: true,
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
        select: {
          id: true,
          email: true,
          nome: true,
          perfil: true,
          stripeCustomerId: true,
        },
      }),
    );
  }

  vincularCliente(usuarioId: string, clienteId: string) {
    return executarComTratamentoPrisma(async () => {
      await this.prisma.usuario.updateMany({
        where: { id: usuarioId, stripeCustomerId: null },
        data: { stripeCustomerId: clienteId },
      });
      const u = await this.prisma.usuario.findUniqueOrThrow({
        where: { id: usuarioId },
        select: { stripeCustomerId: true },
      });
      return u.stripeCustomerId ?? clienteId;
    });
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

  private async uma(where: { id: string } | { stripeSubscriptionId: string }) {
    const l = await this.prisma.assinatura.findUnique({
      where,
      select: selecao,
    });
    return l ? paraAssinatura(l) : null;
  }

  buscar(id: string) {
    return executarComTratamentoPrisma(() => this.uma({ id }));
  }

  buscarPorStripeId(stripeSubscriptionId: string) {
    return executarComTratamentoPrisma(() =>
      this.uma({ stripeSubscriptionId }),
    );
  }

  ultimaDoUsuario(usuarioId: string) {
    return executarComTratamentoPrisma(async () => {
      // Um checkout abandonado (PENDENTE) não esconde a assinatura que vale.
      const l =
        (await this.prisma.assinatura.findFirst({
          where: { usuarioId, status: { not: 'PENDENTE' } },
          orderBy: { criadoEm: 'desc' },
          select: selecao,
        })) ??
        (await this.prisma.assinatura.findFirst({
          where: { usuarioId },
          orderBy: { criadoEm: 'desc' },
          select: selecao,
        }));
      return l ? paraAssinatura(l) : null;
    });
  }

  temPlanoAtivo(usuarioId: string, plano: CodigoPlano) {
    return executarComTratamentoPrisma(
      async () =>
        (await this.prisma.assinatura.count({
          where: { usuarioId, planoCodigo: plano, status: 'ATIVA' },
        })) > 0,
    );
  }

  ativasNoStripe(plano: CodigoPlano) {
    return executarComTratamentoPrisma(async () => {
      const linhas = await this.prisma.assinatura.findMany({
        where: {
          planoCodigo: plano,
          status: 'ATIVA',
          stripeSubscriptionId: { not: null },
        },
        select: { stripeSubscriptionId: true, periodicidade: true },
      });
      return linhas.map((l) => ({
        stripeSubscriptionId: l.stripeSubscriptionId!,
        periodicidade: l.periodicidade,
      }));
    });
  }

  atualizarDoStripe(id: string, dados: DadosDoStripe) {
    return executarComTratamentoPrisma(async () =>
      paraAssinatura(
        await this.prisma.assinatura.update({
          where: { id },
          data: { ...dados, precoMensal: dados.precoMensal.toFixed(2) },
          select: selecao,
        }),
      ),
    );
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

  async listarParaAdmin(
    input: ListarAssinaturasAdminInput,
  ): Promise<PaginaAssinaturasAdmin> {
    const pagina = Math.max(input.pagina, 1);
    const limite = Math.min(Math.max(input.limite, 1), 100);
    const busca = input.busca?.trim();
    const contem = (v: string) => ({ contains: v, mode: 'insensitive' as const });
    const where = {
      status: input.status,
      ...(busca
        ? {
            usuario: {
              OR: [
                { nome: contem(busca) },
                { empresa: { razaoSocial: contem(busca) } },
              ],
            },
          }
        : {}),
    };

    const [linhas, total, porStatus, ativas] = await Promise.all([
      this.prisma.assinatura.findMany({
        where,
        orderBy: { criadoEm: 'desc' },
        skip: (pagina - 1) * limite,
        take: limite,
        select: {
        ...selecao,
        usuario: {
          select: {
            nome: true,
            email: true,
            empresa: { select: { razaoSocial: true } },
          },
        },
      },
      }),
      this.prisma.assinatura.count({ where }),
      this.prisma.assinatura.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.assinatura.groupBy({
        by: ['planoCodigo'],
        where: { status: 'ATIVA' },
        _count: { _all: true },
        _sum: { precoMensal: true },
      }),
    ]);

    const resumoStatus: Record<StatusAssinatura, number> = {
      PENDENTE: 0,
      ATIVA: 0,
      PAUSADA: 0,
      CANCELADA: 0,
    };
    for (const g of porStatus) resumoStatus[g.status] = g._count._all;
    const ativasPorPlano: PaginaAssinaturasAdmin['ativasPorPlano'] = {
      GESTOR: { quantidade: 0, receitaMensal: 0 },
      EMPRESA: { quantidade: 0, receitaMensal: 0 },
    };
    for (const g of ativas)
      ativasPorPlano[g.planoCodigo] = {
        quantidade: g._count._all,
        receitaMensal: Number(g._sum.precoMensal?.toString() ?? 0),
      };

    return {
      itens: linhas.map(({ usuario, ...l }) => ({
        ...paraAssinatura(l),
        cliente: usuario.empresa?.razaoSocial ?? usuario.nome,
        email: usuario.email,
      })),
      total,
      porStatus: resumoStatus,
      ativasPorPlano,
    };
  }

  ativar(id: string, agora: Date) {
    return executarComTratamentoPrisma(() =>
      this.prisma.$transaction(async (tx) => {
        const antes = await tx.assinatura.findUniqueOrThrow({
          where: { id },
          select: { ativadaEm: true },
        });
        const l = await tx.assinatura.update({
          where: { id },
          // Voltar de um cancelamento ou de um atraso mantém a data de início.
          data: {
            status: 'ATIVA',
            ativadaEm: antes.ativadaEm ?? agora,
            encerradaEm: null,
          },
          select: selecao,
        });
        // Só a conta grátis sobe para Gestor; admin e empresa não mudam.
        if (l.planoCodigo === 'GESTOR')
          await tx.usuario.updateMany({
            where: { id: l.usuarioId, perfil: 'CADASTRADO' },
            data: { perfil: 'GESTOR' },
          });
        // Empresa que paga já sai recebendo o resumo diário; quem já escolheu
        // (tem preferência salva) não é mexido.
        if (l.planoCodigo === 'EMPRESA') {
          const empresa = await tx.empresa.findFirst({
            where: { usuarioId: l.usuarioId },
            select: { id: true },
          });
          if (empresa)
            await tx.preferenciaAlerta.createMany({
              data: [{ empresaId: empresa.id, ativo: true, frequencia: 'DIARIA' }],
              skipDuplicates: true,
            });
        }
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

  eventoProcessado(id: string) {
    return executarComTratamentoPrisma(
      async () => (await this.prisma.eventoStripe.count({ where: { id } })) > 0,
    );
  }

  async registrarEvento(id: string, tipo: string) {
    // upsert: duas cópias do mesmo aviso terminando juntas não dão erro.
    await executarComTratamentoPrisma(() =>
      this.prisma.eventoStripe.upsert({
        where: { id },
        create: { id, tipo },
        update: {},
      }),
    );
  }
}
