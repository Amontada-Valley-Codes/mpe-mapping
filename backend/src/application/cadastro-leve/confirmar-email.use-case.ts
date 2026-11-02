import { AuditAction, AuditResource } from '../../domain/audit/audit-event';
import { Perfil, StatusUsuario } from '../../domain/enums';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { AuditService } from '../auth/services/audit.service';
import { TokenConfirmacaoInvalidoError } from './errors/token-confirmacao-invalido.error';
import { hashDoToken } from './hash-do-token';

export type ConfirmarEmailInput = {
  token: string;
  requestId: string;
};

export type ConfirmarEmailOutput = {
  usuarioId: string;
};

export class ConfirmarEmailUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly agora: () => Date = () => new Date(),
  ) {}

  async execute(input: ConfirmarEmailInput): Promise<ConfirmarEmailOutput> {
    const tokenHash = hashDoToken(input.token);

    return this.unitOfWork.executar(async (repositorios) => {
      const momento = this.agora();

      const registro =
        await repositorios.tokensConfirmacaoEmail.buscarPorHash(tokenHash);

      if (!registro || registro.usadoEm || registro.expiraEm <= momento) {
        throw new TokenConfirmacaoInvalidoError();
      }

      const consumido =
        await repositorios.tokensConfirmacaoEmail.marcarComoUsado(
          registro.id,
          momento,
        );

      if (!consumido) {
        throw new TokenConfirmacaoInvalidoError();
      }

      const usuario = await repositorios.usuarios.buscarPorId(
        registro.usuarioId,
      );

      if (
        !usuario ||
        usuario.perfil !== Perfil.CADASTRADO ||
        usuario.status !== StatusUsuario.PENDENTE
      ) {
        throw new TokenConfirmacaoInvalidoError();
      }

      await repositorios.usuarios.atualizarStatus(
        usuario.id,
        StatusUsuario.ATIVO,
      );

      await new AuditService(repositorios.auditorias).registrar({
        autorId: usuario.id,
        acao: AuditAction.EMAIL_CONFIRMADO,
        recurso: AuditResource.USUARIO,
        recursoId: usuario.id,
        requestId: input.requestId,
        antes: { statusUsuario: StatusUsuario.PENDENTE },
        depois: { statusUsuario: StatusUsuario.ATIVO },
      });

      return { usuarioId: usuario.id };
    });
  }
}
