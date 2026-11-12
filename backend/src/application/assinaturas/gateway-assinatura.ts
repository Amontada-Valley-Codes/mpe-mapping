export const GATEWAY_ASSINATURA = Symbol('GATEWAY_ASSINATURA');

/** Falha ao falar com o Mercado Pago. */
export class GatewayAssinaturaError extends Error {}

export type StatusNoGateway = 'pending' | 'authorized' | 'paused' | 'cancelled';

export type NovaAssinaturaNoGateway = {
  /** Id da assinatura no Atlas (vai como referência externa). */
  assinaturaId: string;
  email: string;
  /** Valor de cada cobrança. */
  preco: number;
  /** Meses entre uma cobrança e a próxima (1 no mensal, 12 no anual). */
  meses: number;
  descricao: string;
  /** Para onde o Mercado Pago devolve a pessoa depois do pagamento. */
  retornoUrl: string;
};

export interface GatewayAssinatura {
  /** true quando há credencial; sem ela, o fluxo usa o pagamento simulado. */
  configurado(): boolean;

  criar(
    input: NovaAssinaturaNoGateway,
  ): Promise<{ mercadoPagoId: string; checkoutUrl: string }>;

  /** Para as cobranças futuras da assinatura no Mercado Pago. */
  cancelar(mercadoPagoId: string): Promise<void>;

  consultar(mercadoPagoId: string): Promise<{
    status: StatusNoGateway;
    referenciaExterna: string | null;
  }>;

  /**
   * Confere a assinatura digital do aviso (webhook). Sem segredo configurado,
   * nenhum aviso é aceito.
   */
  avisoAutentico(input: {
    assinatura: string | undefined;
    requestId: string | undefined;
    dataId: string;
  }): boolean;
}
