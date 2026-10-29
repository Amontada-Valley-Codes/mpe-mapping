import { paraInstante } from '../../domain/alertas/datas-alerta';
import type { LicitacaoPncp } from '../../domain/alertas/licitacao-pncp';

/** Licitação de Amontada/CE, aberta, para os testes. Sobrescreva só o que importa. */
export function criarLicitacao(
  sobrescritas: Partial<LicitacaoPncp> = {},
): LicitacaoPncp {
  return {
    numeroControlePncp: '07954480000179-1-025006/2026',
    objeto: 'AQUISIÇÃO DE MATERIAL DE LIMPEZA',
    orgaoNome: 'ESTADO DO CEARA',
    municipioNome: 'Amontada',
    uf: 'CE',
    codigoIbge: '2300754',
    modalidadeNome: 'Dispensa',
    valorEstimado: 1580,
    valorHomologado: null,
    dataPublicacao: paraInstante('2026-10-27T09:00:00.000'),
    dataEncerramentoProposta: paraInstante('2026-10-31T09:00:00.000'),
    linkProcesso: null,
    ...sobrescritas,
  };
}
