export const PLANO_REPOSITORY = Symbol('PLANO_REPOSITORY');

export type CodigoPlano = 'GESTOR' | 'EMPRESA';
export type TipoAlteracaoPreco = 'REDUCAO' | 'AUMENTO';
export type StatusGateway = 'CONFIRMADO' | 'NAO_CONFIGURADO';

export type Plano = {
  codigo: CodigoPlano;
  nome: string;
  precoMensal: number;
  /** Produto, preços atuais e portal no Stripe (vazios até a primeira venda). */
  stripeProdutoId: string | null;
  stripePrecoMensalId: string | null;
  stripePrecoAnualId: string | null;
  stripePortalId: string | null;
  atualizadoEm: Date;
};

export type StripeDoPlano = {
  produtoId: string;
  mensalId: string;
  anualId: string;
  portalId: string;
};

export type AlteracaoPreco = {
  id: string;
  planoCodigo: CodigoPlano;
  precoAnterior: number;
  precoNovo: number;
  tipo: TipoAlteracaoPreco;
  aplicaAssinantesEm: Date;
  statusGateway: StatusGateway;
  autorId: string;
  autorNome: string;
  criadoEm: Date;
};

/** Preço novo cujo prazo para quem já assina chegou. */
export type AlteracaoParaAplicar = {
  id: string;
  planoCodigo: CodigoPlano;
  stripePrecoMensalId: string;
  stripePrecoAnualId: string;
  criadoEm: Date;
};

export interface PlanoRepository {
  listar(): Promise<Plano[]>;

  buscar(codigo: CodigoPlano): Promise<Plano | null>;

  salvarStripe(codigo: CodigoPlano, stripe: StripeDoPlano): Promise<void>;

  /**
   * Grava o preço novo, os preços dele no Stripe (se houver) e o histórico
   * juntos (uma transação).
   */
  registrarAlteracao(input: {
    planoCodigo: CodigoPlano;
    precoAnterior: number;
    precoNovo: number;
    tipo: TipoAlteracaoPreco;
    aplicaAssinantesEm: Date;
    statusGateway: StatusGateway;
    autorId: string;
    stripe: StripeDoPlano | null;
  }): Promise<AlteracaoPreco>;

  historico(codigo: CodigoPlano): Promise<AlteracaoPreco[]>;

  /** Alterações com preço no Stripe, já no prazo e ainda não aplicadas. */
  paraAplicar(agora: Date): Promise<AlteracaoParaAplicar[]>;

  marcarAplicada(id: string, agora: Date): Promise<void>;
}
