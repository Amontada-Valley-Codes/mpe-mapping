import { AppError } from '../../../common/errors/app-error';

export class TokenConfirmacaoInvalidoError extends AppError {
  constructor() {
    super(
      'TOKEN_CONFIRMACAO_INVALIDO',
      400,
      'Link de confirmação inválido ou expirado.',
    );

    this.name = 'TokenConfirmacaoInvalidoError';
  }
}
