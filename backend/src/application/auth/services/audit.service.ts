import type { AuditoriaEntity } from '../../../domain/entities/auditoria.entity';

import type { AuditoriaRepository } from '../../../domain/repositories/auditoria.repository';

import type { AuditEvent } from '../../../domain/audit/audit-event';

import { validarAuditEvent } from '../../../domain/audit/audit-rules';

import { sanitizarAuditPayload } from '../../../domain/audit/audit-sanitizer';

export class AuditService {
  constructor(private readonly auditorias: AuditoriaRepository) {}

  async registrar(evento: AuditEvent): Promise<AuditoriaEntity> {
    validarAuditEvent(evento);

    const antes = sanitizarAuditPayload(evento.antes);

    const depois = sanitizarAuditPayload(evento.depois);

    const metadados = sanitizarAuditPayload(evento.metadados);

    return this.auditorias.registrar({
      autorId: evento.autorId,

      acao: evento.acao,

      entidade: evento.recurso,
      entidadeId: evento.recursoId,

      requestId: evento.requestId,

      motivo: evento.motivo?.trim() || null,

      dadosAntes: antes,
      dadosDepois: depois,
      metadados,
    });
  }
}
