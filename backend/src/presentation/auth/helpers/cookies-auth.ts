import type { FastifyReply } from 'fastify';

export type TokensDeSessao = {
  accessToken: string;
  refreshToken: string;
};

/**
 * Grava os cookies HttpOnly da sessão (access_token e refresh_token).
 * Usado pelo login, pela renovação e pelo início do cadastro MPE.
 */
export function gravarCookiesDeSessao(
  reply: FastifyReply,
  tokens: TokensDeSessao,
): void {
  const isProduction = process.env.NODE_ENV === 'production';

  const sameSite =
    process.env.COOKIE_SAME_SITE === 'strict'
      ? 'strict'
      : process.env.COOKIE_SAME_SITE === 'none'
        ? 'none'
        : 'lax';

  const opcoes = {
    httpOnly: true,
    secure: isProduction,
    sameSite,
    path: '/',
  } as const;

  reply.setCookie('access_token', tokens.accessToken, opcoes);
  reply.setCookie('refresh_token', tokens.refreshToken, opcoes);
}
