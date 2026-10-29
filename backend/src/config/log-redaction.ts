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
