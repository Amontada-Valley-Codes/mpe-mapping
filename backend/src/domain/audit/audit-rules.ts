import {
  AuditAction,
  type AuditEvent,
} from './audit-event';

const ACOES_COM_MOTIVO_OBRIGATORIO =
  new Set<AuditAction>([
    AuditAction.CADASTRO_MPE_REJEITADO,
    AuditAction.CORRECAO_SOLICITADA,
    AuditAction.EMPRESA_BLOQUEADA,
    AuditAction.GESTOR_BLOQUEADO,
  ]);

export class AuditEventInvalidoError
  extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuditEventInvalidoError';
  }
}

export function validarAuditEvent(
  evento: AuditEvent,
): void {
  if (!evento.requestId.trim()) {
    throw new AuditEventInvalidoError(
      'requestId é obrigatório.',
    );
  }

  if (!evento.recursoId.trim()) {
    throw new AuditEventInvalidoError(
      'recursoId é obrigatório.',
    );
  }

  if (
    ACOES_COM_MOTIVO_OBRIGATORIO.has(
      evento.acao,
    ) &&
    !evento.motivo?.trim()
  ) {
    throw new AuditEventInvalidoError(
      'Motivo é obrigatório para esta ação.',
    );
  }
}