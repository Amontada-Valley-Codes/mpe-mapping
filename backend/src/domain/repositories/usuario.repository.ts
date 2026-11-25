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

/** Linha da lista de usuários da admin. Nunca carrega senha nem tokens. */
export type UsuarioAdmin = {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  status: StatusUsuario;
  /** Razão social da empresa (perfil MPE); null nos outros perfis. */
  organizacao: string | null;
  criadoEm: Date;
  /** Início da sessão mais recente (cada renovação abre uma nova). */
  ultimoAcessoEm: Date | null;
};

export type ListarUsuariosAdminInput = {
  pagina: number;
  limite: number;
  busca?: string;
  perfil?: Perfil;
};

export type PaginaUsuariosAdmin = {
  itens: UsuarioAdmin[];
  /** Total com os filtros aplicados. */
  total: number;
  /** Total de cada perfil na base inteira (sem filtros), para as abas da tela. */
  totaisPorPerfil: Record<Perfil, number>;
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

  listarParaAdmin(input: ListarUsuariosAdminInput): Promise<PaginaUsuariosAdmin>;
}
