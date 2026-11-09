import { AppError } from '../../../common/errors/app-error';

export class LimiteAcompanhadasError extends AppError {
  constructor(limite: number) {
    super(
      'LIMITE_ACOMPANHADAS',
      409,
      `Você já acompanha o máximo de ${limite} oportunidades. Deixe de acompanhar alguma para adicionar outra.`,
    );

    this.name = 'LimiteAcompanhadasError';
  }
}
