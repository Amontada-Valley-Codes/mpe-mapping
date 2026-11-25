import { Inject, Injectable } from '@nestjs/common';

import type { UsuarioEntity } from '../../../../domain/entities/usuario.entity';

import {
  type CriarUsuarioInput,
  type ListarUsuariosAdminInput,
  type PaginaUsuariosAdmin,
  type UsuarioRepository,
  type UsuarioParaAutenticacao,
} from '../../../../domain/repositories/usuario.repository';

import { Perfil, StatusUsuario } from '../../../../domain/enums';

import { PrismaService } from '../prisma.service';
import type { PrismaDatabaseClient } from '../prisma-database-client';

import {
  UsuarioPrismaMapper,
  usuarioSeguroSelect,
} from '../mappers/usuario-prisma.mapper';

import { executarComTratamentoPrisma } from '../prisma-error-translator';

@Injectable()
export class PrismaUsuarioRepository implements UsuarioRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async buscarPorId(id: string): Promise<UsuarioEntity | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: {
        id,
      },
      select: usuarioSeguroSelect,
    });

    return usuario ? UsuarioPrismaMapper.paraDominio(usuario) : null;
  }

  async buscarPorEmailNormalizado(
    emailNormalizado: string,
  ): Promise<UsuarioEntity | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: {
        emailNormalizado,
      },
      select: usuarioSeguroSelect,
    });

    return usuario ? UsuarioPrismaMapper.paraDominio(usuario) : null;
  }

  async buscarParaAutenticacao(
    emailNormalizado: string,
  ): Promise<UsuarioParaAutenticacao | null> {
    return this.paraAutenticacao({ emailNormalizado });
  }

  async buscarParaAutenticacaoPorId(
    id: string,
  ): Promise<UsuarioParaAutenticacao | null> {
    return this.paraAutenticacao({ id });
  }

  async trocarSenha(
    id: string,
    senhaHashAtual: string,
    novaSenhaHash: string,
  ): Promise<boolean> {
    const resultado = await this.prisma.usuario.updateMany({
      where: { id, senhaHash: senhaHashAtual },
      data: { senhaHash: novaSenhaHash },
    });

    return resultado.count === 1;
  }

  private async paraAutenticacao(
    where: { id: string } | { emailNormalizado: string },
  ): Promise<UsuarioParaAutenticacao | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where,
      select: {
        id: true,
        senhaHash: true,
        perfil: true,
        status: true,
      },
    });

    return usuario
      ? {
          id: usuario.id,
          senhaHash: usuario.senhaHash,
          perfil: usuario.perfil as Perfil,
          status: usuario.status as StatusUsuario,
        }
      : null;
  }

  async criar(input: CriarUsuarioInput): Promise<UsuarioEntity> {
    return executarComTratamentoPrisma(async () => {
      const usuario = await this.prisma.usuario.create({
        data: {
          nome: input.nome,
          email: input.email,
          emailNormalizado: input.emailNormalizado,
          senhaHash: input.senhaHash,
          perfil: input.perfil,
          status: input.status,
          primeiroAcessoPendente: input.primeiroAcessoPendente ?? false,
          codigoMunicipio: input.codigoMunicipio ?? null,
          interesse: input.interesse ?? null,
        },
        select: usuarioSeguroSelect,
      });

      return UsuarioPrismaMapper.paraDominio(usuario);
    });
  }

  async atualizarStatus(
    id: string,
    status: StatusUsuario,
  ): Promise<UsuarioEntity> {
    return executarComTratamentoPrisma(async () => {
      const usuario = await this.prisma.usuario.update({
        where: {
          id,
        },
        data: {
          status: status,
          inativadoEm: status === StatusUsuario.INATIVO ? new Date() : null,
        },
        select: usuarioSeguroSelect,
      });

      return UsuarioPrismaMapper.paraDominio(usuario);
    });
  }

  async listarParaAdmin(
    input: ListarUsuariosAdminInput,
  ): Promise<PaginaUsuariosAdmin> {
    const pagina = Math.max(input.pagina, 1);
    const limite = Math.min(Math.max(input.limite, 1), 100);
    const busca = input.busca?.trim();

    const where = {
      perfil: input.perfil,
      ...(busca
        ? {
            OR: [
              { nome: { contains: busca, mode: 'insensitive' as const } },
              { emailNormalizado: { contains: busca.toLowerCase() } },
              {
                empresa: {
                  razaoSocial: { contains: busca, mode: 'insensitive' as const },
                },
              },
            ],
          }
        : {}),
    };

    const [linhas, total, porPerfil] = await Promise.all([
      this.prisma.usuario.findMany({
        where,
        orderBy: { criadoEm: 'desc' },
        skip: (pagina - 1) * limite,
        take: limite,
        // Só o que a tela usa: nada de senhaHash, tokens ou Stripe.
        select: {
          id: true,
          nome: true,
          email: true,
          perfil: true,
          status: true,
          criadoEm: true,
          empresa: { select: { razaoSocial: true } },
          sessoes: {
            orderBy: { criadoEm: 'desc' },
            take: 1,
            select: { criadoEm: true },
          },
        },
      }),
      this.prisma.usuario.count({ where }),
      this.prisma.usuario.groupBy({ by: ['perfil'], _count: { _all: true } }),
    ]);

    const totaisPorPerfil = Object.fromEntries(
      Object.values(Perfil).map((perfil) => [perfil, 0]),
    ) as Record<Perfil, number>;
    for (const grupo of porPerfil)
      totaisPorPerfil[grupo.perfil as Perfil] = grupo._count._all;

    return {
      itens: linhas.map((u) => ({
        id: u.id,
        nome: u.nome,
        email: u.email,
        perfil: u.perfil as Perfil,
        status: u.status as StatusUsuario,
        organizacao: u.empresa?.razaoSocial ?? null,
        criadoEm: u.criadoEm,
        ultimoAcessoEm: u.sessoes[0]?.criadoEm ?? null,
      })),
      total,
      totaisPorPerfil,
    };
  }
}
