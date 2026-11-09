import { Inject, Injectable } from '@nestjs/common';

import { AuditAction } from '../../../domain/audit/audit-event';
import {
  StatusCadastro,
  TipoDecisaoCadastro,
  type TipoDocumento,
} from '../../../domain/enums';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../auth.tokens';
import {
  CadastroNaoEncontradoAdminError,
  MotivoObrigatorioError,
} from '../errors/cadastro-admin.errors';
import { NotificacoesCadastroService } from './notificacoes-cadastro.service';
import { registrarDecisaoCadastro } from './registrar-decisao-cadastro';

export type SolicitarCorrecaoCadastroInput = {
  empresaId: string;
  adminId: string;
  requestId: string;
  tipoDocumento: TipoDocumento;
  motivo: string;
};

export type DecisaoCadastroResultado = {
  empresaId: string;
  statusCadastro: StatusCadastro;
  decisaoId: string;
};

@Injectable()
export class SolicitarCorrecaoCadastroService {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    private readonly notificacoes: NotificacoesCadastroService,
  ) {}

  async executar(
    input: SolicitarCorrecaoCadastroInput,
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

      return registrarDecisaoCadastro(repos, {
        empresa,
        para: StatusCadastro.CORRECAO_NECESSARIA,
        tipo: TipoDecisaoCadastro.SOLICITAR_CORRECAO,
        acaoAuditoria: AuditAction.CORRECAO_SOLICITADA,
        adminId: input.adminId,
        requestId: input.requestId,
        motivo,
        tipoDocumento: input.tipoDocumento,
      });
    });

    await this.notificacoes.tentarEnviarSemFalhar();

    return {
      empresaId: input.empresaId,
      statusCadastro: StatusCadastro.CORRECAO_NECESSARIA,
      decisaoId: decisao.id,
    };
  }
}
