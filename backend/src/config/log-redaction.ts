/**
 * Campos que o pino-http gravaria por padrão (req.headers / res.headers) e que carregam
 * credenciais: cookies de sessão (access_token, refresh_token), token CSRF e Authorization.
 */
export const logRedaction = {
  paths: [
    'req.headers.authorization',
    'req.headers.cookie',
    'req.headers["x-csrf-token"]',
    'res.headers["set-cookie"]',
  ],
  remove: true,
};

type Requisicao = { id?: unknown; method?: string; url?: string };
type Resposta = { statusCode: number };

/** Uma linha curta por requisição: método, URL (com os filtros), status e tempo; sem os headers. */
export const logCompacto = {
  serializers: {
    req: (req: Requisicao) => ({
      id: req.id,
      method: req.method,
      url: req.url,
    }),
    res: (res: Resposta) => ({ statusCode: res.statusCode }),
  },
  customSuccessMessage: (req: Requisicao, res: Resposta, ms: number) =>
    `${req.method} ${req.url} ${res.statusCode} ${Math.round(ms)}ms`,
  customErrorMessage: (req: Requisicao, res: Resposta) =>
    `${req.method} ${req.url} ${res.statusCode} falhou`,
};
