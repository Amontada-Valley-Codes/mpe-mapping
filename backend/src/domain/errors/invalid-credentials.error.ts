import { AppError } from '../../common/errors/app-error';

export class InvalidCredentialsError extends AppError {
  constructor() {
    super('CREDENCIAIS_INVALIDAS', 401, 'E-mail ou senha inválidos.');
  }
}
