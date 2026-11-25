import { Inject, Injectable } from '@nestjs/common';
import type {
  AlteracaoPreco,
  CodigoPlano,
  Plano,
  PlanoRepository,
  StatusGateway,
  StripeDoPlano,
  TipoAlteracaoPreco,
} from '../../../../domain/repositories/plano.repository';
import { PrismaService } from '../prisma.service';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

type Decimalish = { toString(): string };

const plano = (linha: {
  codigo: CodigoPlano;
  nome: string;
  precoMensal: Decimalish;
  stripeProdutoId: string | null;
  stripePrecoMensalId: string | null;
  stripePrecoAnualId: string | null;
  stripePortalId: string | null;
  atualizadoEm: Date;
}): Plano => ({
  codigo: linha.codigo,
  nome: linha.nome,
  precoMensal: Number(linha.precoMensal.toString()),
  stripeProdutoId: linha.stripeProdutoId,
  stripePrecoMensalId: linha.stripePrecoMensalId,
  stripePrecoAnualId: linha.stripePrecoAnualId,
  stripePortalId: linha.stripePortalId,
  atualizadoEm: linha.atualizadoEm,
});

const colunasStripe = (s: StripeDoPlano) => ({
  stripeProdutoId: s.produtoId,
  stripePrecoMensalId: s.mensalId,
  stripePrecoAnualId: s.anualId,
  stripePortalId: s.portalId,
});

const selecaoAlteracao = {
  id: true,
  planoCodigo: true,
  precoAnterior: true,
  precoNovo: true,
  tipo: true,
  aplicaAssinantesEm: true,
  statusGateway: true,
  autorId: true,
  criadoEm: true,
  autor: { select: { nome: true } },
} as const;

const alteracao = ({
  autor,
  ...linha
}: {
  id: string;
  planoCodigo: CodigoPlano;
  precoAnterior: Decimalish;
  precoNovo: Decimalish;
  tipo: TipoAlteracaoPreco;
  aplicaAssinantesEm: Date;
  statusGateway: StatusGateway;
  autorId: string;
  criadoEm: Date;
  autor: { nome: string };
}): AlteracaoPreco => ({
  ...linha,
  precoAnterior: Number(linha.precoAnterior.toString()),
  precoNovo: Number(linha.precoNovo.toString()),
  autorNome: autor.nome,
});

@Injectable()
export class PrismaPlanoRepository implements PlanoRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  listar() {
    return executarComTratamentoPrisma(async () =>
      (await this.prisma.plano.findMany({ orderBy: { codigo: 'asc' } })).map(
        plano,
      ),
    );
  }

  buscar(codigo: CodigoPlano) {
    return executarComTratamentoPrisma(async () => {
      const linha = await this.prisma.plano.findUnique({ where: { codigo } });
      return linha ? plano(linha) : null;
    });
  }

  async salvarStripe(codigo: CodigoPlano, stripe: StripeDoPlano) {
    await executarComTratamentoPrisma(() =>
      this.prisma.plano.update({
        where: { codigo },
        data: colunasStripe(stripe),
      }),
    );
  }

  registrarAlteracao({
    stripe,
    ...input
  }: {
    planoCodigo: CodigoPlano;
    precoAnterior: number;
    precoNovo: number;
    tipo: TipoAlteracaoPreco;
    aplicaAssinantesEm: Date;
    statusGateway: StatusGateway;
    autorId: string;
    stripe: StripeDoPlano | null;
  }) {
    return executarComTratamentoPrisma(async () => {
      const [, linha] = await this.prisma.$transaction([
        this.prisma.plano.update({
          where: { codigo: input.planoCodigo },
          data: {
            precoMensal: input.precoNovo.toFixed(2),
            ...(stripe ? colunasStripe(stripe) : {}),
          },
        }),
        this.prisma.alteracaoPreco.create({
          data: {
            ...input,
            precoAnterior: input.precoAnterior.toFixed(2),
            precoNovo: input.precoNovo.toFixed(2),
            stripePrecoMensalId: stripe?.mensalId ?? null,
            stripePrecoAnualId: stripe?.anualId ?? null,
          },
          select: selecaoAlteracao,
        }),
      ]);
      return alteracao(linha);
    });
  }

  paraAplicar(agora: Date) {
    return executarComTratamentoPrisma(async () => {
      const linhas = await this.prisma.alteracaoPreco.findMany({
        where: {
          aplicadaEm: null,
          aplicaAssinantesEm: { lte: agora },
          stripePrecoMensalId: { not: null },
          stripePrecoAnualId: { not: null },
        },
        orderBy: { criadoEm: 'asc' },
        select: {
          id: true,
          planoCodigo: true,
          stripePrecoMensalId: true,
          stripePrecoAnualId: true,
          criadoEm: true,
        },
      });
      return linhas.map((l) => ({
        ...l,
        stripePrecoMensalId: l.stripePrecoMensalId!,
        stripePrecoAnualId: l.stripePrecoAnualId!,
      }));
    });
  }

  async marcarAplicada(id: string, agora: Date) {
    await executarComTratamentoPrisma(() =>
      this.prisma.alteracaoPreco.update({
        where: { id },
        data: { aplicadaEm: agora },
      }),
    );
  }

  historico(codigo: CodigoPlano) {
    return executarComTratamentoPrisma(async () =>
      (
        await this.prisma.alteracaoPreco.findMany({
          where: { planoCodigo: codigo },
          orderBy: { criadoEm: 'desc' },
          take: 50,
          select: selecaoAlteracao,
        })
      ).map(alteracao),
    );
  }
}
