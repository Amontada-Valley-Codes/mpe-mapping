import { createHmac, timingSafeEqual } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';

import {
  GatewayAssinaturaError,
  type GatewayAssinatura,
  type NovaAssinaturaNoGateway,
  type StatusNoGateway,
} from '../../../application/assinaturas/gateway-assinatura';

const API = 'https://api.mercadopago.com';
const TIMEOUT_MS = 10_000;
const STATUS: StatusNoGateway[] = [
  'pending',
  'authorized',
  'paused',
  'cancelled',
];

/**
 * Assinatura mensal (preapproval) no Mercado Pago, sem plano associado: o
 * Atlas define o valor e manda a pessoa para o link de pagamento (init_point).
 * Credenciais: MERCADOPAGO_ACCESS_TOKEN e MERCADOPAGO_WEBHOOK_SECRET.
 */
@Injectable()
export class MercadoPagoAssinaturaGateway implements GatewayAssinatura {
  private readonly logger = new Logger(MercadoPagoAssinaturaGateway.name);

  private get token() {
    return process.env.MERCADOPAGO_ACCESS_TOKEN?.trim() || null;
  }

  configurado() {
    return !!this.token;
  }

  async criar(input: NovaAssinaturaNoGateway) {
    const corpo = await this.chamar('POST', '/preapproval', {
      reason: input.descricao,
      external_reference: input.assinaturaId,
      payer_email: input.email,
      back_url: input.retornoUrl,
      status: 'pending',
      auto_recurring: {
        frequency: input.meses,
        frequency_type: 'months',
        transaction_amount: input.preco,
        currency_id: 'BRL',
      },
    });
    const id = typeof corpo.id === 'string' ? corpo.id : null;
    const url = typeof corpo.init_point === 'string' ? corpo.init_point : null;
    if (!id || !url)
      throw new GatewayAssinaturaError('Resposta sem id ou link de pagamento.');
    return { mercadoPagoId: id, checkoutUrl: url };
  }

  async cancelar(mercadoPagoId: string) {
    await this.chamar(
      'PUT',
      `/preapproval/${encodeURIComponent(mercadoPagoId)}`,
      { status: 'cancelled' },
    );
  }

  async consultar(mercadoPagoId: string) {
    const corpo = await this.chamar(
      'GET',
      `/preapproval/${encodeURIComponent(mercadoPagoId)}`,
    );
    const status = STATUS.find((s) => s === corpo.status) ?? 'pending';
    return {
      status,
      referenciaExterna:
        typeof corpo.external_reference === 'string'
          ? corpo.external_reference
          : null,
    };
  }

  /** Formato do Mercado Pago: x-signature "ts=...,v1=..." sobre id, request-id e ts. */
  avisoAutentico(input: {
    assinatura: string | undefined;
    requestId: string | undefined;
    dataId: string;
  }) {
    const segredo = process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim();
    if (!segredo || !input.assinatura || !input.requestId) return false;
    const partes = Object.fromEntries(
      input.assinatura.split(',').map((p) => {
        const [k, ...v] = p.trim().split('=');
        return [k, v.join('=')];
      }),
    ) as Record<string, string | undefined>;
    if (!partes.ts || !partes.v1) return false;
    const manifesto = `id:${input.dataId.toLowerCase()};request-id:${input.requestId};ts:${partes.ts};`;
    const esperada = Buffer.from(
      createHmac('sha256', segredo).update(manifesto).digest('hex'),
    );
    const recebida = Buffer.from(partes.v1);
    return (
      esperada.length === recebida.length && timingSafeEqual(esperada, recebida)
    );
  }

  private async chamar(
    metodo: 'GET' | 'POST' | 'PUT',
    caminho: string,
    corpo?: unknown,
  ): Promise<Record<string, unknown>> {
    const token = this.token;
    if (!token)
      throw new GatewayAssinaturaError('Mercado Pago não configurado.');
    let resposta: Response;
    try {
      resposta = await fetch(`${API}${caminho}`, {
        method: metodo,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (erro) {
      this.logger.error(`Mercado Pago indisponível: ${String(erro)}`);
      throw new GatewayAssinaturaError('Mercado Pago indisponível.');
    }
    if (!resposta.ok) {
      this.logger.error(`Mercado Pago recusou: HTTP ${resposta.status}`);
      throw new GatewayAssinaturaError(`HTTP ${resposta.status}`);
    }
    return (await resposta.json()) as Record<string, unknown>;
  }
}
