import type { DecisaoCadastroEntity } from '../entities/decisao-cadastro.entity';
import type { DocumentoEntity } from '../entities/documento.entity';
import { TipoDecisaoCadastro, type TipoDocumento } from '../enums';

export type EstadoCorrecao = 'ABERTA' | 'ATENDIDA';

export type CorrecaoHistorico = {
  id: string;
  tipoDocumento: TipoDocumento | null;
  motivo: string | null;
  solicitadaEm: Date;
  estado: EstadoCorrecao;
};

/**
 * Uma solicitação de correção está ATENDIDA quando o MPE enviou uma versão
 * do documento pedido depois da solicitação. Sem isso ela continua ABERTA.
 * Da mais recente para a mais antiga.
 */
export function montarHistoricoCorrecoes(
  decisoes: readonly DecisaoCadastroEntity[],
  documentos: readonly DocumentoEntity[],
): CorrecaoHistorico[] {
  return decisoes
    .filter((decisao) => decisao.tipo === TipoDecisaoCadastro.SOLICITAR_CORRECAO)
    .map((decisao) => {
      const atendida =
        decisao.tipoDocumento !== null &&
        documentos.some(
          (documento) =>
            documento.tipo === decisao.tipoDocumento &&
            documento.criadoEm.getTime() > decisao.criadoEm.getTime(),
        );

      return {
        id: decisao.id,
        tipoDocumento: decisao.tipoDocumento,
        motivo: decisao.motivo,
        solicitadaEm: decisao.criadoEm,
        estado: atendida ? ('ATENDIDA' as const) : ('ABERTA' as const),
      };
    })
    .sort((a, b) => b.solicitadaEm.getTime() - a.solicitadaEm.getTime());
}
