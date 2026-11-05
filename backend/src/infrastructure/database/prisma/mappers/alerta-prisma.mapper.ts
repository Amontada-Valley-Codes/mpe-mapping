import type {
  OportunidadeAcompanhada as PrismaOportunidadeAcompanhada,
  PreferenciaAlerta as PrismaPreferenciaAlerta,
} from '../../../../generated/prisma/client';

import type {
  OportunidadeAcompanhadaEntity,
  PreferenciaAlertaEntity,
} from '../../../../domain/entities/alerta.entity';

export class AlertaPrismaMapper {
  static preferenciaParaDominio(
    preferencia: PrismaPreferenciaAlerta,
  ): PreferenciaAlertaEntity {
    return {
      id: preferencia.id,
      empresaId: preferencia.empresaId,
      ativo: preferencia.ativo,
      frequencia: preferencia.frequencia,
      ultimoResumoEm: preferencia.ultimoResumoEm,
      criadoEm: preferencia.criadoEm,
      atualizadoEm: preferencia.atualizadoEm,
    };
  }

  static acompanhadaParaDominio(
    acompanhada: PrismaOportunidadeAcompanhada,
  ): OportunidadeAcompanhadaEntity {
    return {
      id: acompanhada.id,
      empresaId: acompanhada.empresaId,
      numeroControlePncp: acompanhada.numeroControlePncp,
      criadoEm: acompanhada.criadoEm,
    };
  }
}
