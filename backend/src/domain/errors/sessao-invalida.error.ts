import { AppError } from '../../common/errors/app-error';

/** Refresh token ausente, inválido, expirado ou de usuário sem permissão de renovar: responde 401. */
export class SessaoInvalidaError extends AppError {
  constructor(message = 'Sessão inválida ou expirada.') {
    super('SESSAO_INVALIDA', 401, message);
  }
}
