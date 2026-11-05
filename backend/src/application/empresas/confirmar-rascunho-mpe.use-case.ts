import { AuditAction, AuditResource } from '../../domain/audit/audit-event';
import { StatusCadastro } from '../../domain/enums';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { podeTransicionarCadastro } from '../../domain/transitions/cadastro.transitions';
import { AuditService } from '../auth/services/audit.service';
import { CadastroForaDoRascunhoError } from './errors/cadastro-fora-do-rascunho.error';
import { CadastroNaoEncontradoError } from './errors/cadastro-nao-encontrado.error';

export const PROXIMA_ETAPA_ENVIAR_DOCUMENTOS = 'ENVIAR_DOCUMENTOS';

export type ConfirmarRascunhoMpeInput = {
  /** Usuário da sessão. A empresa é sempre a vinculada a ele. */
  usuarioId: string;
  requestId: string;
};

export type ConfirmarRascunhoMpeOutput = {
  empresaId: string;
  statusCadastro: StatusCadastro;
  proximaEtapa: typeof PROXIMA_ETAPA_ENVIAR_DOCUMENTOS;
};

export class ConfirmarRascunhoMpeUseCase {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  async execute(
    input: ConfirmarRascunhoMpeInput,
  ): Promise<ConfirmarRascunhoMpeOutput> {
    return this.unitOfWork.executar(async (repositorios) => {
      const empresa = await repositorios.empresas.buscarPorUsuarioId(
        input.usuarioId,
      );

      if (!empresa) {
        throw new CadastroNaoEncontradoError();
      }

      const statusAnterior = empresa.statusCadastro;
      const novoStatus = StatusCadastro.DOCUMENTOS_PENDENTES;

      // Só um rascunho pode ser confirmado, e apenas pelo responsável (MPE).
      if (
        statusAnterior !== StatusCadastro.RASCUNHO ||
        !podeTransicionarCadastro(statusAnterior, novoStatus, 'MPE')
      ) {
        throw new CadastroForaDoRascunhoError();
      }

      const atualizada = await repositorios.empresas.atualizarStatus(
        empresa.id,
        novoStatus,
      );

      await new AuditService(repositorios.auditorias).registrar({
        autorId: input.usuarioId,
        acao: AuditAction.CADASTRO_MPE_CONFIRMADO,
        recurso: AuditResource.EMPRESA,
        recursoId: empresa.id,
        requestId: input.requestId,
        antes: { statusCadastro: statusAnterior },
        depois: { statusCadastro: atualizada.statusCadastro },
      });

      return {
        empresaId: empresa.id,
        statusCadastro: atualizada.statusCadastro,
        proximaEtapa: PROXIMA_ETAPA_ENVIAR_DOCUMENTOS,
      };
    });
  }
}
