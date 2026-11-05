import { AuditAction, AuditResource } from '../../domain/audit/audit-event';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { AuditService } from '../auth/services/audit.service';
import { TokenDescadastroInvalidoError } from './errors/token-descadastro-invalido.error';
import type { AssinadorDeDescadastro } from './ports/assinador-de-descadastro';

export type DescadastrarComunicacoesInput = {
  token: string;
  requestId: string;
};

export type DescadastrarComunicacoesOutput = {
  revogados: number;
};

export class DescadastrarComunicacoesUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly assinador: AssinadorDeDescadastro,
    private readonly agora: () => Date = () => new Date(),
  ) {}

  async execute(
    input: DescadastrarComunicacoesInput,
  ): Promise<DescadastrarComunicacoesOutput> {
    const usuarioId = this.assinador.validar(input.token);

    if (!usuarioId) {
      throw new TokenDescadastroInvalidoError();
    }

    return this.unitOfWork.executar(async (repositorios) => {
      const usuario = await repositorios.usuarios.buscarPorId(usuarioId);

      if (!usuario) {
        throw new TokenDescadastroInvalidoError();
      }

      const revogados = await repositorios.consentimentos.revogarTodosDoUsuario(
        usuarioId,
        this.agora(),
      );

      if (revogados > 0) {
        await new AuditService(repositorios.auditorias).registrar({
          autorId: usuarioId,
          acao: AuditAction.COMUNICACOES_DESCADASTRADAS,
          recurso: AuditResource.USUARIO,
          recursoId: usuarioId,
          requestId: input.requestId,
          depois: { consentimentosRevogados: revogados },
        });
      }

      return { revogados };
    });
  }
}
