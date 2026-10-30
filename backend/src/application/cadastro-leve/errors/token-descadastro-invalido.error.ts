import { AppError } from '../../../common/errors/app-error';

export class TokenDescadastroInvalidoError extends AppError {
  constructor() {
    super(
      'TOKEN_DESCADASTRO_INVALIDO',
      400,
      'Link de descadastro inválido.',
    );

    this.name = 'TokenDescadastroInvalidoError';
  }
}