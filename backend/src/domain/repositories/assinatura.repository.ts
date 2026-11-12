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
  mercadoPagoId: string | null;
  ativadaEm: Date | null;
  encerradaEm: Date | null;
  criadoEm: Date;
};

export type Assinante = {
  id: string;
  email: string;
  perfil: string;
};

export interface AssinaturaRepository {
  assinante(usuarioId: string): Promise<Assinante | null>;

  criar(input: {
    usuarioId: string;
    planoCodigo: CodigoPlano;
    precoMensal: number;
    periodicidade: PeriodicidadeAssinatura;
  }): Promise<Assinatura>;

  buscar(id: string): Promise<Assinatura | null>;

  buscarPorMercadoPagoId(mercadoPagoId: string): Promise<Assinatura | null>;

  ultimaDoUsuario(usuarioId: string): Promise<Assinatura | null>;

  /** A assinatura ATIVA mais recente da pessoa, se houver. */
  ativaDoUsuario(usuarioId: string): Promise<Assinatura | null>;

  vincularMercadoPago(id: string, mercadoPagoId: string): Promise<void>;

  /** Assinatura ATIVA e a conta vira GESTOR, juntas (uma transação). */
  ativar(id: string, agora: Date): Promise<Assinatura>;

  /**
   * Assinatura PAUSADA ou CANCELADA e a conta volta a ser CADASTRADO (conta
   * grátis), juntas. Não mexe em quem não é GESTOR (ex.: admin).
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
}
