import type { StatusGateway } from '../../domain/repositories/plano.repository';

export const GATEWAY_PAGAMENTO = Symbol('GATEWAY_PAGAMENTO');

/** Falha do gateway: o preço não muda no site. */
export class GatewayRecusouError extends Error {}

export interface GatewayPagamento {
  /**
   * Atualiza o preço do plano de assinatura no gateway.
   * NAO_CONFIGURADO quando não há credencial ou id do plano (ambiente local).
   * Lança GatewayRecusouError quando o gateway responde com erro.
   */
  atualizarPrecoPlano(
    planoGatewayId: string | null,
    preco: number,
  ): Promise<StatusGateway>;
}
