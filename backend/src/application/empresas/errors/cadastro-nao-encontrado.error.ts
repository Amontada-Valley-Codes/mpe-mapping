import { AppError } from '../../../common/errors/app-error';

export class CadastroNaoEncontradoError extends AppError {
  constructor() {
    super(
      'CADASTRO_NAO_ENCONTRADO',
      404,
      'Nenhum cadastro de empresa foi encontrado para este usuário.',
    );

    this.name = 'CadastroNaoEncontradoError';
  }
}
