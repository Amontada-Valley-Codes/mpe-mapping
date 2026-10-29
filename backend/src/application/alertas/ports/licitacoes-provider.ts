import type { LicitacaoPncp } from '../../../domain/alertas/licitacao-pncp';

export type FiltroPublicadasDesde = {
  /** Código IBGE do município (7 dígitos). */
  codigoIbge: string;
  /** Só entram as licitações publicadas depois deste instante. */
  desde: Date;
};

export interface LicitacoesProvider {
  /** Licitações do município publicadas depois de `desde`, mais recentes primeiro. */
  listarPublicadasDesde(
    filtro: FiltroPublicadasDesde,
  ): Promise<LicitacaoPncp[]>;

  /**
   * Dados atuais das oportunidades pedidas (para conferir o prazo das acompanhadas).
   * Número desconhecido simplesmente não volta na lista.
   */
  buscarPorNumeros(numerosControlePncp: string[]): Promise<LicitacaoPncp[]>;
}
