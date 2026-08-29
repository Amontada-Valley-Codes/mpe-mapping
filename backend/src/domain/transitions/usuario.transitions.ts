import { StatusUsuario } from "../enums";

export type ResponsavelTransicaoUsuario =
  | "SISTEMA"
  | "ADMIN"
  | "USUARIO";

export type TransicaoUsuario = {
  de: StatusUsuario;
  para: StatusUsuario;
  responsaveis: readonly ResponsavelTransicaoUsuario[];
};

export const USUARIO_TRANSITIONS: readonly TransicaoUsuario[] = [
  {
    de: StatusUsuario.PENDENTE,
    para: StatusUsuario.ATIVO,
    responsaveis: ["SISTEMA", "ADMIN"],
  },
  {
    de: StatusUsuario.PENDENTE,
    para: StatusUsuario.BLOQUEADO,
    responsaveis: ["ADMIN"],
  },
  {
    de: StatusUsuario.ATIVO,
    para: StatusUsuario.INATIVO,
    responsaveis: ["ADMIN", "USUARIO"],
  },
  {
    de: StatusUsuario.ATIVO,
    para: StatusUsuario.BLOQUEADO,
    responsaveis: ["ADMIN"],
  },
  {
    de: StatusUsuario.INATIVO,
    para: StatusUsuario.ATIVO,
    responsaveis: ["ADMIN"],
  },
  {
    de: StatusUsuario.BLOQUEADO,
    para: StatusUsuario.ATIVO,
    responsaveis: ["ADMIN"],
  },
];

export function podeTransicionarUsuario(
  atual: StatusUsuario,
  proximo: StatusUsuario,
  responsavel: ResponsavelTransicaoUsuario,
): boolean {
  return USUARIO_TRANSITIONS.some(
    (transicao) =>
      transicao.de === atual &&
      transicao.para === proximo &&
      transicao.responsaveis.includes(responsavel),
  );
}