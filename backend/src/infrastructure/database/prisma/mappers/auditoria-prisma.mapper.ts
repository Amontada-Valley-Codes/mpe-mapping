import type { Auditoria as PrismaAuditoria } from "../../../../generated/prisma/client";

import type { AuditoriaEntity } from "../../../../domain/entities/auditoria.entity";

export class AuditoriaPrismaMapper {
  static paraDominio(
    auditoria: PrismaAuditoria,
  ): AuditoriaEntity {
    return {
      id: auditoria.id,

      autorId: auditoria.autorId,

      acao: auditoria.acao,

      entidade: auditoria.entidade,
      entidadeId: auditoria.entidadeId,

      requestId: auditoria.requestId,
      motivo: auditoria.motivo,

      dadosAntes: auditoria.dadosAntes,
      dadosDepois: auditoria.dadosDepois,
      metadados: auditoria.metadados,

      criadoEm: auditoria.criadoEm,
    };
  }
}