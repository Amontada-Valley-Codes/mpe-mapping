import { Inject, Injectable } from '@nestjs/common';
import type {
  CategoriaChamado,
  Chamado,
  ChamadoRepository,
  ResumoChamado,
  StatusChamado,
} from '../../../../domain/repositories/chamado.repository';
import { PrismaService } from '../prisma.service';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

const resumo = {
  id: true,
  usuarioId: true,
  assunto: true,
  categoria: true,
  status: true,
  criadoEm: true,
  atualizadoEm: true,
  usuario: { select: { nome: true, email: true } },
} as const;

const completo = {
  ...resumo,
  mensagens: {
    orderBy: { criadoEm: 'asc' },
    select: {
      id: true,
      autorId: true,
      daEquipe: true,
      texto: true,
      criadoEm: true,
    },
  },
} as const;

type LinhaResumo = {
  id: string;
  usuarioId: string;
  assunto: string;
  categoria: CategoriaChamado;
  status: StatusChamado;
  criadoEm: Date;
  atualizadoEm: Date;
  usuario: { nome: string; email: string };
};

function paraResumo({ usuario, ...linha }: LinhaResumo): ResumoChamado {
  return { ...linha, usuarioNome: usuario.nome, usuarioEmail: usuario.email };
}

function paraChamado(
  linha: LinhaResumo & { mensagens: Chamado['mensagens'] },
): Chamado {
  return { ...paraResumo(linha), mensagens: linha.mensagens };
}

@Injectable()
export class PrismaChamadoRepository implements ChamadoRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  criar(input: {
    usuarioId: string;
    categoria: CategoriaChamado;
    assunto: string;
    texto: string;
  }) {
    return executarComTratamentoPrisma(async () =>
      paraChamado(
        await this.prisma.chamado.create({
          data: {
            usuarioId: input.usuarioId,
            assunto: input.assunto,
            categoria: input.categoria,
            mensagens: {
              create: { autorId: input.usuarioId, texto: input.texto },
            },
          },
          select: completo,
        }),
      ),
    );
  }

  buscar(id: string) {
    return executarComTratamentoPrisma(async () => {
      const linha = await this.prisma.chamado.findUnique({
        where: { id },
        select: completo,
      });
      return linha ? paraChamado(linha) : null;
    });
  }

  listarDoUsuario(usuarioId: string) {
    return executarComTratamentoPrisma(async () =>
      (
        await this.prisma.chamado.findMany({
          where: { usuarioId },
          orderBy: { atualizadoEm: 'desc' },
          select: resumo,
        })
      ).map(paraResumo),
    );
  }

  listar(status?: StatusChamado) {
    return executarComTratamentoPrisma(async () =>
      (
        await this.prisma.chamado.findMany({
          where: status ? { status } : {},
          orderBy: { atualizadoEm: 'desc' },
          take: 200,
          select: resumo,
        })
      ).map(paraResumo),
    );
  }

  adicionarMensagem(input: {
    chamadoId: string;
    autorId: string;
    daEquipe: boolean;
    texto: string;
    novoStatus?: StatusChamado;
  }) {
    return executarComTratamentoPrisma(async () =>
      paraChamado(
        await this.prisma.chamado.update({
          where: { id: input.chamadoId },
          data: {
            ...(input.novoStatus ? { status: input.novoStatus } : {}),
            // Atualiza a data mesmo sem mudar o status, para ordenar a fila.
            atualizadoEm: new Date(),
            mensagens: {
              create: {
                autorId: input.autorId,
                daEquipe: input.daEquipe,
                texto: input.texto,
              },
            },
          },
          select: completo,
        }),
      ),
    );
  }

  atualizarStatus(id: string, status: StatusChamado) {
    return executarComTratamentoPrisma(async () =>
      paraChamado(
        await this.prisma.chamado.update({
          where: { id },
          data: { status },
          select: completo,
        }),
      ),
    );
  }
}
