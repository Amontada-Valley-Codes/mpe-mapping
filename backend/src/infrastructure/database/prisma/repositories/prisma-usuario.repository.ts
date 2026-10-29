import { Inject, Injectable } from '@nestjs/common';

import {
  Perfil as PrismaPerfil,
  StatusUsuario as PrismaStatusUsuario,
} from '../../../../generated/prisma/client';

import type { UsuarioEntity } from '../../../../domain/entities/usuario.entity';

import {
  type CriarUsuarioInput,
  type UsuarioRepository,
  type UsuarioParaAutenticacao,
} from '../../../../domain/repositories/usuario.repository';

import {
  Perfil,
  StatusUsuario,
} from '../../../../domain/enums';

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

  async buscarPorId(
    id: string,
  ): Promise<UsuarioEntity | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: {
        id,
      },
      select: usuarioSeguroSelect,
    });

    return usuario
      ? UsuarioPrismaMapper.paraDominio(usuario)
      : null;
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

    return usuario
      ? UsuarioPrismaMapper.paraDominio(usuario)
      : null;
  }

  async buscarParaAutenticacao(
    emailNormalizado: string,
  ): Promise<UsuarioParaAutenticacao | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: {
        emailNormalizado,
      },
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

  async criar(
    input: CriarUsuarioInput,
  ): Promise<UsuarioEntity> {
    return executarComTratamentoPrisma(async () => {
      const usuario = await this.prisma.usuario.create({
        data: {
          nome: input.nome,
          email: input.email,
          emailNormalizado: input.emailNormalizado,
          senhaHash: input.senhaHash,
          perfil: input.perfil as PrismaPerfil,
          status: input.status as PrismaStatusUsuario,
          primeiroAcessoPendente:
            input.primeiroAcessoPendente ?? false,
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
          status: status as PrismaStatusUsuario,
          inativadoEm:
            status === StatusUsuario.INATIVO
              ? new Date()
              : null,
        },
        select: usuarioSeguroSelect,
      });

      return UsuarioPrismaMapper.paraDominio(usuario);
    });
  }
}