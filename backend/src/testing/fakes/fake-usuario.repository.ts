import {
  Perfil,
  StatusUsuario,
} from "../../domain/enums";

import type { UsuarioEntity } from "../../domain/entities/usuario.entity";

import type {
  CriarUsuarioInput,
  UsuarioRepository,
} from "../../domain/repositories/usuario.repository";

export class FakeUsuarioRepository
  implements UsuarioRepository
{
  public usuarios: UsuarioEntity[] = [];

  async buscarPorId(
    id: string,
  ): Promise<UsuarioEntity | null> {
    return (
      this.usuarios.find(
        (usuario) => usuario.id === id,
      ) ?? null
    );
  }

  async buscarPorEmailNormalizado(
    emailNormalizado: string,
  ): Promise<UsuarioEntity | null> {
    return (
      this.usuarios.find(
        (usuario) =>
          usuario.emailNormalizado ===
          emailNormalizado,
      ) ?? null
    );
  }

  async criar(
    input: CriarUsuarioInput,
  ): Promise<UsuarioEntity> {
    const agora = new Date();

    const usuario: UsuarioEntity = {
      id: crypto.randomUUID(),

      nome: input.nome,

      email: input.email,
      emailNormalizado: input.emailNormalizado,

      perfil: input.perfil as Perfil,
      status: input.status as StatusUsuario,

      primeiroAcessoPendente:
        input.primeiroAcessoPendente ?? false,

      criadoEm: agora,
      atualizadoEm: agora,
      inativadoEm: null,
    };

    this.usuarios.push(usuario);

    return usuario;
  }

  async atualizarStatus(
    id: string,
    status: StatusUsuario,
  ): Promise<UsuarioEntity> {
    const usuario = await this.buscarPorId(id);

    if (!usuario) {
      throw new Error(
        "Usuário não encontrado no FakeUsuarioRepository.",
      );
    }

    usuario.status = status;
    usuario.atualizadoEm = new Date();

    usuario.inativadoEm =
      status === StatusUsuario.INATIVO
        ? new Date()
        : null;

    return usuario;
  }
}