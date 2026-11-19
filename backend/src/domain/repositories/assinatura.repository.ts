import type { CodigoPlano } from './plano.repository';

export const ASSINATURA_REPOSITORY = Symbol('ASSINATURA_REPOSITORY');

export type StatusAssinatura = 'PENDENTE' | 'ATIVA' | 'PAUSADA' | 'CANCELADA';

export type PeriodicidadeAssinatura = 'MENSAL' | 'ANUAL';

export type Assinatura = {
  id: string;
  usuarioId: string;
  planoCodigo: CodigoPlano;
  status: StatusAssinatura;
  precoMensal: number;
  periodicidade: PeriodicidadeAssinatura;
  stripeSubscriptionId: string | null;
  /** Status como o Stripe informa (active, past_due...). */
  statusStripe: string | null;
  /** Fim do período já pago, vindo do Stripe. */
  fimDoPeriodo: Date | null;
  ativadaEm: Date | null;
  encerradaEm: Date | null;
  criadoEm: Date;
};

/** Assinatura na lista da admin, com quem paga. */
export type AssinaturaAdmin = Assinatura & {
  /** Razão social da empresa, ou o nome de quem assina. */
  cliente: string;
  email: string;
};

export type ListarAssinaturasAdminInput = {
  pagina: number;
  limite: number;
  status?: StatusAssinatura;
  /** Nome de quem assina ou razão social da empresa. */
  busca?: string;
};

export type PaginaAssinaturasAdmin = {
  itens: AssinaturaAdmin[];
  /** Total com os filtros aplicados. */
  total: number;
  /** Na base inteira, sem filtros: para as abas e os cartões da tela. */
  porStatus: Record<StatusAssinatura, number>;
  ativasPorPlano: Record<CodigoPlano, { quantidade: number; receitaMensal: number }>;
};

export type Assinante = {
  id: string;
  email: string;
  nome: string;
  perfil: string;
  stripeCustomerId: string | null;
};

/** O que o Atlas copia do Stripe a cada aviso. */
export type DadosDoStripe = {
  stripeSubscriptionId: string;
  statusStripe: string;
  fimDoPeriodo: Date;
  planoCodigo: CodigoPlano;
  periodicidade: PeriodicidadeAssinatura;
  precoMensal: number;
};

export interface AssinaturaRepository {
  assinante(usuarioId: string): Promise<Assinante | null>;

  /**
   * Grava o cliente do Stripe só se o usuário ainda não tiver um e devolve o
   * que ficou gravado (num clique duplo, o primeiro vence).
   */
  vincularCliente(usuarioId: string, clienteId: string): Promise<string>;

  criar(input: {
    usuarioId: string;
    planoCodigo: CodigoPlano;
    precoMensal: number;
    periodicidade: PeriodicidadeAssinatura;
  }): Promise<Assinatura>;

  buscar(id: string): Promise<Assinatura | null>;

  buscarPorStripeId(stripeSubscriptionId: string): Promise<Assinatura | null>;

  ultimaDoUsuario(usuarioId: string): Promise<Assinatura | null>;

  /** Libera recurso pago: a pessoa tem assinatura ATIVA deste plano. */
  temPlanoAtivo(usuarioId: string, plano: CodigoPlano): Promise<boolean>;

  /** Assinaturas ATIVAS do plano no Stripe, para receber um preço novo. */
  ativasNoStripe(
    plano: CodigoPlano,
  ): Promise<
    { stripeSubscriptionId: string; periodicidade: PeriodicidadeAssinatura }[]
  >;

  /** Copia o estado do Stripe; o status do Atlas muda pelas transições abaixo. */
  atualizarDoStripe(id: string, dados: DadosDoStripe): Promise<Assinatura>;

  /**
   * Assinatura ATIVA e a conta grátis vira GESTOR, juntas (uma transação).
   * No plano Empresa, liga o alerta diário se a empresa ainda não escolheu.
   */
  ativar(id: string, agora: Date): Promise<Assinatura>;

  /** Da mais nova para a mais antiga, paginada, com o resumo da base inteira. */
  listarParaAdmin(
    input: ListarAssinaturasAdminInput,
  ): Promise<PaginaAssinaturasAdmin>;

  /**
   * Assinatura PAUSADA ou CANCELADA e a conta volta a ser CADASTRADO (conta
   * grátis), juntas. Não mexe em quem não é GESTOR (ex.: admin, empresa).
   */
  encerrar(
    id: string,
    status: 'PAUSADA' | 'CANCELADA',
    agora: Date,
  ): Promise<Assinatura>;

  /**
   * Cancelada, mas o acesso segue até o fim do período já pago
   * (encerradaEm = acessoAte). A conta continua GESTOR até lá.
   */
  agendarCancelamento(id: string, acessoAte: Date): Promise<Assinatura>;

  /**
   * Devolve à conta grátis quem tem cancelamento vencido (encerradaEm já
   * passou) e nenhuma outra assinatura ativa. Devolve quantas contas mudaram.
   */
  rebaixarVencidas(agora: Date): Promise<number>;

  /** O aviso do Stripe com este id já foi processado com sucesso. */
  eventoProcessado(id: string): Promise<boolean>;

  registrarEvento(id: string, tipo: string): Promise<void>;
}
