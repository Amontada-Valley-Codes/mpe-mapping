import { AppError } from '../../../common/errors/app-error';

export class CnpjInvalidError extends AppError {
  constructor() {
    super('CNPJ_INVALIDO', 400, 'O CNPJ informado é inválido.');

    this.name = 'CnpjInvalidError';
  }
}
