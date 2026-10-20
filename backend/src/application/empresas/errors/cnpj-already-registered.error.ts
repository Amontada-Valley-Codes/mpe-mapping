import { AppError } from '../../../common/errors/app-error';

export class CnpjAlreadyRegisteredError extends AppError {
  constructor() {
    super(
      'CNPJ_JA_CADASTRADO',
      409,
      'Já existe uma empresa cadastrada com este CNPJ.',
    );

    this.name = 'CnpjAlreadyRegisteredError';
  }
}
