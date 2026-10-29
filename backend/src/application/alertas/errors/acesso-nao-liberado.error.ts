import { AppError } from '../../../common/errors/app-error';

export class AcessoNaoLiberadoError extends AppError {
  constructor() {
    super(
      'ACESSO_NAO_LIBERADO',
      403,
      'O acesso da empresa ao módulo de oportunidades ainda não foi liberado.',
    );

    this.name = 'AcessoNaoLiberadoError';
  }
}
