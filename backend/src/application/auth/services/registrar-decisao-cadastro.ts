import { AuditAction, AuditResource } from '../../../domain/audit/audit-event';
import type { EmpresaEntity } from '../../../domain/entities/empresa.entity';
import type {
  StatusCadastro,
  TipoDecisaoCadastro,
  TipoDocumento,
} from '../../../domain/enums';
import type { RepositoriosTransacionais } from '../../../domain/repositories/unit-of-work';
import {
  podeTransicionarCadastro,
  transicaoCadastroExigeMotivo,
} from '../../../domain/transitions/cadastro.transitions';
import {
  DecisaoConcorrenteError,
  MotivoObrigatorioError,
  TransicaoCadastroInvalidaError,
} from '../errors/cadastro-admin.errors';
import { AuditService } from './audit.service';

export type RegistrarDecisaoCadastroInput = {
  empresa: EmpresaEntity;
  para: StatusCadastro;
  tipo: TipoDecisaoCadastro;
  acaoAuditoria: AuditAction;
  adminId: string;
  requestId: string;
  motivo?: string | null;
  tipoDocumento?: TipoDocumento | null;
  metadados?: Record<string, unknown>;
};

/**
 * Parte comum das decisões do ADMIN. Precisa rodar DENTRO de uma transação:
 * valida a transição, troca o estado de forma condicional (barra decisões
 * duplicadas e corridas), grava decisão, auditoria e notificação juntas.
 * Qualquer falha desfaz tudo.
 */
export async function registrarDecisaoCadastro(
  repos: RepositoriosTransacionais,
  input: RegistrarDecisaoCadastroInput,
) {
  const statusAnterior = input.empresa.statusCadastro;

  if (!podeTransicionarCadastro(statusAnterior, input.para, 'ADMIN')) {
    throw new TransicaoCadastroInvalidaError(statusAnterior);
  }

  if (
    transicaoCadastroExigeMotivo(statusAnterior, input.para, 'ADMIN') &&
    !input.motivo?.trim()
  ) {
    throw new MotivoObrigatorioError();
  }

  const alterou = await repos.empresas.transicionarStatus({
    id: input.empresa.id,
    de: [statusAnterior],
    para: input.para,
  });

  if (!alterou) {
    throw new DecisaoConcorrenteError();
  }

  const decisao = await repos.decisoes.criar({
    empresaId: input.empresa.id,
    autorId: input.adminId,
    tipo: input.tipo,
    statusAnterior,
    statusNovo: input.para,
    motivo: input.motivo ?? null,
    tipoDocumento: input.tipoDocumento ?? null,
    requestId: input.requestId,
  });

  await new AuditService(repos.auditorias).registrar({
    autorId: input.adminId,
    acao: input.acaoAuditoria,
    recurso: AuditResource.EMPRESA,
    recursoId: input.empresa.id,
    requestId: input.requestId,
    motivo: input.motivo ?? null,
    antes: { statusCadastro: statusAnterior },
    depois: { statusCadastro: input.para },
    metadados: {
      decisaoId: decisao.id,
      ...(input.tipoDocumento ? { tipoDocumento: input.tipoDocumento } : {}),
      ...input.metadados,
    },
  });

  await repos.notificacoesCadastro.criar({
    empresaId: input.empresa.id,
    decisaoId: decisao.id,
    tipo: input.tipo,
  });

  return decisao;
}
