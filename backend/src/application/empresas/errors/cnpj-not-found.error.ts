import { AppError } from '../../../common/errors/app-error';

export class CnpjNotFoundError extends AppError {
  constructor() {
    super(
      'CNPJ_NAO_ENCONTRADO',
      404,
      'O CNPJ não foi encontrado na consulta externa.',
    );

    this.name = 'CnpjNotFoundError';
  }
}
