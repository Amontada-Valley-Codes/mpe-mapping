import { Injectable, Logger } from '@nestjs/common';
import {
  GatewayRecusouError,
  type GatewayPagamento,
} from '../../../application/planos/gateway-pagamento';
import type { StatusGateway } from '../../../domain/repositories/plano.repository';

const API = 'https://api.mercadopago.com';
const TIMEOUT_MS = 10_000;

/**
 * Atualiza o valor do plano de assinatura (preapproval_plan) no Mercado Pago.
 * Sem MERCADOPAGO_ACCESS_TOKEN ou sem o id do plano, devolve NAO_CONFIGURADO
 * para o ambiente local continuar funcionando.
 *
 * Isso muda o valor para novas assinaturas. Atualizar as assinaturas já
 * ativas (preapproval de cada assinante) depende de guardarmos essas
 * assinaturas; ver o relatório de implementação.
 */
@Injectable()
export class MercadoPagoGateway implements GatewayPagamento {
  private readonly logger = new Logger(MercadoPagoGateway.name);

  async atualizarPrecoPlano(
    planoGatewayId: string | null,
    preco: number,
  ): Promise<StatusGateway> {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
    if (!token || !planoGatewayId) return 'NAO_CONFIGURADO';

    let resposta: Response;
    try {
      resposta = await fetch(
        `${API}/preapproval_plan/${encodeURIComponent(planoGatewayId)}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            auto_recurring: { transaction_amount: preco, currency_id: 'BRL' },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
    } catch (erro) {
      this.logger.error(`Mercado Pago indisponível: ${String(erro)}`);
      throw new GatewayRecusouError('Mercado Pago indisponível.');
    }

    if (!resposta.ok) {
      this.logger.error(`Mercado Pago recusou: HTTP ${resposta.status}`);
      throw new GatewayRecusouError(`HTTP ${resposta.status}`);
    }
    return 'CONFIRMADO';
  }
}
