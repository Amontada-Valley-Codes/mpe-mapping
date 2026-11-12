import { Perfil, StatusUsuario } from '../enums';
import type { UsuarioEntity } from '../entities/usuario.entity';

export type CriarUsuarioInput = {
  nome: string;
  email: string;
  emailNormalizado: string;
  senhaHash: string;
  perfil: Perfil;
  status: StatusUsuario;
  primeiroAcessoPendente?: boolean;
  codigoMunicipio?: string | null;
  interesse?: string | null;
};

export type UsuarioParaAutenticacao = {
  id: string;
  senhaHash: string;
  perfil: Perfil;
  status: StatusUsuario;
};

export interface UsuarioRepository {
  buscarPorId(id: string): Promise<UsuarioEntity | null>;

  buscarPorEmailNormalizado(
    emailNormalizado: string,
  ): Promise<UsuarioEntity | null>;

  buscarParaAutenticacao(
    emailNormalizado: string,
  ): Promise<UsuarioParaAutenticacao | null>;

  buscarParaAutenticacaoPorId(
    id: string,
  ): Promise<UsuarioParaAutenticacao | null>;

  /** Troca só se a senha ainda for `senhaHashAtual`; devolve se trocou. */
  trocarSenha(
    id: string,
    senhaHashAtual: string,
    novaSenhaHash: string,
  ): Promise<boolean>;

  criar(input: CriarUsuarioInput): Promise<UsuarioEntity>;

  atualizarStatus(id: string, status: StatusUsuario): Promise<UsuarioEntity>;
}
