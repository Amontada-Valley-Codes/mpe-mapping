import { AppError } from '../../../common/errors/app-error';

export class EmailNaoConfirmadoError extends AppError {
  constructor() {
    super(
      'EMAIL_NAO_CONFIRMADO',
      403,
      'Confirme o seu e-mail para entrar. Enviamos o link quando você criou a conta.',
    );

    this.name = 'EmailNaoConfirmadoError';
  }
}
