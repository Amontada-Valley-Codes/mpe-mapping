import { AppError } from '../../../common/errors/app-error';

export class TokenRedefinicaoSenhaInvalidoError extends AppError {
  constructor() {
    super(
      'TOKEN_REDEFINICAO_SENHA_INVALIDO',
      400,
      'Este link de troca de senha não vale mais. Peça um novo.',
    );

    this.name = 'TokenRedefinicaoSenhaInvalidoError';
  }
}
