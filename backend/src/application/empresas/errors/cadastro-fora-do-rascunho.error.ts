import { AppError } from '../../../common/errors/app-error';

export class CadastroForaDoRascunhoError extends AppError {
  constructor() {
    super(
      'CADASTRO_FORA_DO_RASCUNHO',
      409,
      'O cadastro não está em rascunho e não pode ser confirmado novamente.',
    );

    this.name = 'CadastroForaDoRascunhoError';
  }
}
