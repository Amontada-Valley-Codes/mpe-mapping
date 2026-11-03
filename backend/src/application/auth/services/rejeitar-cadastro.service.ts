import { Inject, Injectable } from '@nestjs/common';

import { AuditAction } from '../../../domain/audit/audit-event';
import { StatusCadastro, TipoDecisaoCadastro } from '../../../domain/enums';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../auth.tokens';
import {
  CadastroNaoEncontradoAdminError,
  MotivoObrigatorioError,
} from '../errors/cadastro-admin.errors';
import { NotificacoesCadastroService } from './notificacoes-cadastro.service';
import { registrarDecisaoCadastro } from './registrar-decisao-cadastro';
import type { DecisaoCadastroResultado } from './solicitar-correcao-cadastro.service';

export type RejeitarCadastroInput = {
  empresaId: string;
  adminId: string;
  requestId: string;
  motivo: string;
};

@Injectable()
export class RejeitarCadastroService {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    private readonly notificacoes: NotificacoesCadastroService,
  ) {}

  async executar(
    input: RejeitarCadastroInput,
  ): Promise<DecisaoCadastroResultado> {
    const motivo = input.motivo.trim();

    if (!motivo) {
      throw new MotivoObrigatorioError();
    }

    const decisao = await this.unitOfWork.executar(async (repos) => {
      const empresa = await repos.empresas.buscarPorId(input.empresaId);

      if (!empresa) {
        throw new CadastroNaoEncontradoAdminError();
      }

      // A rejeição NÃO apaga documentos: eles ficam retidos (storage e banco)
      // até uma rotina de retenção própria decidir, com auditoria RETENCAO_EXECUTADA.
      return registrarDecisaoCadastro(repos, {
        empresa,
        para: StatusCadastro.REJEITADO,
        tipo: TipoDecisaoCadastro.REJEITAR,
        acaoAuditoria: AuditAction.CADASTRO_MPE_REJEITADO,
        adminId: input.adminId,
        requestId: input.requestId,
        motivo,
        metadados: { documentos: 'RETIDOS' },
      });
    });

    await this.notificacoes.tentarEnviarSemFalhar();

    return {
      empresaId: input.empresaId,
      statusCadastro: StatusCadastro.REJEITADO,
      decisaoId: decisao.id,
    };
  }
}
