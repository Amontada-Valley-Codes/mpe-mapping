import type {
  FiltroPublicadasDesde,
  LicitacoesProvider,
} from '../../application/alertas/ports/licitacoes-provider';
import type { LicitacaoPncp } from '../../domain/alertas/licitacao-pncp';

export class FakeLicitacoesProvider implements LicitacoesProvider {
  public licitacoes: LicitacaoPncp[] = [];

  /** Se definido, toda consulta rejeita com este erro (para simular o serviço fora do ar). */
  public erro: Error | null = null;

  listarPublicadasDesde(
    filtro: FiltroPublicadasDesde,
  ): Promise<LicitacaoPncp[]> {
    if (this.erro) {
      return Promise.reject(this.erro);
    }

    return Promise.resolve(
      this.licitacoes
        .filter(
          (licitacao) =>
            licitacao.codigoIbge === filtro.codigoIbge &&
            licitacao.dataPublicacao.getTime() > filtro.desde.getTime(),
        )
        .sort(
          (a, b) => b.dataPublicacao.getTime() - a.dataPublicacao.getTime(),
        ),
    );
  }

  buscarPorNumeros(numerosControlePncp: string[]): Promise<LicitacaoPncp[]> {
    if (this.erro) {
      return Promise.reject(this.erro);
    }

    const pedidos = new Set(numerosControlePncp);

    return Promise.resolve(
      this.licitacoes.filter((licitacao) =>
        pedidos.has(licitacao.numeroControlePncp),
      ),
    );
  }
}
