import type { SessaoEntity } from '../../../../domain/entities/sessao.entity';

export class SessaoPrismaMapper {
  static paraDominio(sessao: {
    id: string;
    usuarioId: string;
    refreshTokenHash: string;
    expiraEm: Date;
    revogadaEm: Date | null;
    criadoEm: Date;
  }): SessaoEntity {
    return {
      id: sessao.id,
      usuarioId: sessao.usuarioId,
      refreshTokenHash: sessao.refreshTokenHash,
      expiraEm: sessao.expiraEm,
      revogadaEm: sessao.revogadaEm,
      criadoEm: sessao.criadoEm,
    };
  }
}
