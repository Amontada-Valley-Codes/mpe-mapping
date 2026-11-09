import { AppError } from '../../../common/errors/app-error';

export class EmailAlreadyRegisteredError extends AppError {
  constructor() {
    super(
      'EMAIL_JA_CADASTRADO',
      409,
      'Já existe um cadastro com este e-mail. Faça login ou recupere o acesso.',
    );

    this.name = 'EmailAlreadyRegisteredError';
  }
}
