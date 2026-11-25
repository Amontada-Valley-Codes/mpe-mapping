import { AppError } from '../../../common/errors/app-error';

/** 402: falta a assinatura ativa do plano Empresa para este recurso. */
export class AssinaturaNecessariaError extends AppError {
  constructor() {
    super(
      'ASSINATURA_NECESSARIA',
      402,
      'Este recurso faz parte do plano Empresa. Assine para usar.',
    );

    this.name = 'AssinaturaNecessariaError';
  }
}
