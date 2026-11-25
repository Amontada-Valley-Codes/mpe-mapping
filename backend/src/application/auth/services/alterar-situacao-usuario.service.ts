import { Inject, Injectable } from '@nestjs/common';

import { AuditAction, AuditResource } from '../../../domain/audit/audit-event';
import { StatusUsuario } from '../../../domain/enums';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { podeTransicionarUsuario } from '../../../domain/transitions/usuario.transitions';
import { UNIT_OF_WORK } from '../auth.tokens';
import {
  AutoDesativacaoError,
  SituacaoUsuarioInvalidaError,
  UsuarioNaoEncontradoError,
} from '../errors/situacao-usuario.errors';
import { AuditService } from './audit.service';

export type AlterarSituacaoUsuarioInput = {
  usuarioId: string;
  ativo: boolean;
  adminId: string;
  requestId: string;
};

/**
 * Desativa (ATIVO → INATIVO) ou reativa (INATIVO/BLOQUEADO → ATIVO) um usuário,
 * seguindo usuario.transitions. Desativar derruba as sessões na hora. Pedir a
 * situação que o usuário já tem não muda nada nem gera auditoria.
 */
@Injectable()
export class AlterarSituacaoUsuarioService {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async executar(input: AlterarSituacaoUsuarioInput) {
    return this.unitOfWork.executar(async (repos) => {
      const usuario = await repos.usuarios.buscarPorId(input.usuarioId);
      if (!usuario) throw new UsuarioNaoEncontradoError();
      if (!input.ativo && usuario.id === input.adminId)
        throw new AutoDesativacaoError();

      const para = input.ativo ? StatusUsuario.ATIVO : StatusUsuario.INATIVO;
      if (usuario.status === para) return { id: usuario.id, status: para };
      if (!podeTransicionarUsuario(usuario.status, para, 'ADMIN'))
        throw new SituacaoUsuarioInvalidaError(usuario.status);

      await repos.usuarios.atualizarStatus(usuario.id, para);
      if (!input.ativo) await repos.sessoes.revogarTodasDoUsuario(usuario.id);

      await new AuditService(repos.auditorias).registrar({
        autorId: input.adminId,
        acao: input.ativo
          ? AuditAction.USUARIO_REATIVADO
          : AuditAction.USUARIO_DESATIVADO,
        recurso: AuditResource.USUARIO,
        recursoId: usuario.id,
        requestId: input.requestId,
        motivo: null,
        antes: { status: usuario.status },
        depois: { status: para },
        metadados: { origem: 'admin-usuarios' },
      });

      return { id: usuario.id, status: para };
    });
  }
}
