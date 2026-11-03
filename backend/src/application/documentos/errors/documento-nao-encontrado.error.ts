import { AppError } from '../../../common/errors/app-error';

export class DocumentoNaoEncontradoError extends AppError {
  constructor() {
    super('DOCUMENTO_NAO_ENCONTRADO', 404, 'Documento não encontrado.');
    this.name = 'DocumentoNaoEncontradoError';
  }
}
