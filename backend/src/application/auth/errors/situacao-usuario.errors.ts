import { AppError } from '../../../common/errors/app-error';
import type { StatusUsuario } from '../../../domain/enums';

export class UsuarioNaoEncontradoError extends AppError {
  constructor() {
    super('USUARIO_NAO_ENCONTRADO', 404, 'Usuário não encontrado.');
    this.name = 'UsuarioNaoEncontradoError';
  }
}

export class AutoDesativacaoError extends AppError {
  constructor() {
    super('AUTO_DESATIVACAO', 409, 'Você não pode desativar a própria conta.');
    this.name = 'AutoDesativacaoError';
  }
}

/** Ex.: quem ainda está PENDENTE não pode ser desativado (usuario.transitions). */
export class SituacaoUsuarioInvalidaError extends AppError {
  constructor(statusAtual: StatusUsuario) {
    super(
      'SITUACAO_USUARIO_INVALIDA',
      409,
      'A situação atual deste usuário não permite essa mudança.',
      { statusAtual },
    );
    this.name = 'SituacaoUsuarioInvalidaError';
  }
}
