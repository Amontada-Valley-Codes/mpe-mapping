import type { Prisma } from '../../../../generated/prisma/client';

import {
  Perfil,
  StatusUsuario,
} from '../../../../domain/enums';

import type { UsuarioEntity } from '../../../../domain/entities/usuario.entity';

export const usuarioSeguroSelect = {
  id: true,
  nome: true,
  email: true,
  emailNormalizado: true,
  perfil: true,
  status: true,
  primeiroAcessoPendente: true,
  codigoMunicipio: true,
  interesse: true,
  criadoEm: true,
  atualizadoEm: true,
  inativadoEm: true,
} satisfies Prisma.UsuarioSelect;

export type UsuarioPersistenciaSeguro =
  Prisma.UsuarioGetPayload<{
    select: typeof usuarioSeguroSelect;
  }>;

export class UsuarioPrismaMapper {
  static paraDominio(
    usuario: UsuarioPersistenciaSeguro,
  ): UsuarioEntity {
    return {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      emailNormalizado: usuario.emailNormalizado,
      perfil: usuario.perfil as Perfil,
      status: usuario.status as StatusUsuario,
      primeiroAcessoPendente:
        usuario.primeiroAcessoPendente,
      codigoMunicipio: usuario.codigoMunicipio,
      interesse: usuario.interesse,
      criadoEm: usuario.criadoEm,
      atualizadoEm: usuario.atualizadoEm,
      inativadoEm: usuario.inativadoEm,
    };
  }
}