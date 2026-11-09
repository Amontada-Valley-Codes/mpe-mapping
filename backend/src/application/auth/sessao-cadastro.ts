import { EscopoSessao, Perfil, StatusUsuario } from '../../domain/enums';

/** Duração da sessão de cadastro (mais curta que a sessão comum de 7 dias). */
export const SESSAO_CADASTRO_EXPIRATION_MS = 2 * 60 * 60 * 1000;

/**
 * Regra única do escopo da sessão: um responsável MPE ainda PENDENTE só
 * pode ter sessão limitada ao cadastro. Qualquer outro usuário tem sessão
 * completa (o AuthGuard continua barrando os bloqueados e inativos).
 */
export function escopoDaSessao(
  perfil: Perfil,
  status: StatusUsuario,
): EscopoSessao {
  return perfil === Perfil.MPE && status === StatusUsuario.PENDENTE
    ? EscopoSessao.CADASTRO
    : EscopoSessao.COMPLETO;
}
