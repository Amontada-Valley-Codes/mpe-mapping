import { Inject, Injectable } from '@nestjs/common';
import type {
  AlteracaoPreco,
  CodigoPlano,
  Plano,
  PlanoRepository,
  StatusGateway,
  TipoAlteracaoPreco,
} from '../../../../domain/repositories/plano.repository';
import { PrismaService } from '../prisma.service';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

type Decimalish = { toString(): string };

const plano = (linha: {
  codigo: CodigoPlano;
  nome: string;
  precoMensal: Decimalish;
  mercadoPagoPlanoId: string | null;
  atualizadoEm: Date;
}): Plano => ({ ...linha, precoMensal: Number(linha.precoMensal.toString()) });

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

  registrarAlteracao(input: {
    planoCodigo: CodigoPlano;
    precoAnterior: number;
    precoNovo: number;
    tipo: TipoAlteracaoPreco;
    aplicaAssinantesEm: Date;
    statusGateway: StatusGateway;
    autorId: string;
  }) {
    return executarComTratamentoPrisma(async () => {
      const [, linha] = await this.prisma.$transaction([
        this.prisma.plano.update({
          where: { codigo: input.planoCodigo },
          data: { precoMensal: input.precoNovo.toFixed(2) },
        }),
        this.prisma.alteracaoPreco.create({
          data: {
            ...input,
            precoAnterior: input.precoAnterior.toFixed(2),
            precoNovo: input.precoNovo.toFixed(2),
          },
          select: selecaoAlteracao,
        }),
      ]);
      return alteracao(linha);
    });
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
