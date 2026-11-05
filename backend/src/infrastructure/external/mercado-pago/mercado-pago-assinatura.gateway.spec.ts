import { createHmac } from 'node:crypto';

import { MercadoPagoAssinaturaGateway } from './mercado-pago-assinatura.gateway';

const SEGREDO = 'segredo-de-teste-do-webhook';

function assinar(dataId: string, requestId: string, ts: string) {
  const v1 = createHmac('sha256', SEGREDO)
    .update(`id:${dataId};request-id:${requestId};ts:${ts};`)
    .digest('hex');
  return `ts=${ts},v1=${v1}`;
}

describe('MercadoPagoAssinaturaGateway.avisoAutentico', () => {
  const gateway = new MercadoPagoAssinaturaGateway();
  const original = process.env.MERCADOPAGO_WEBHOOK_SECRET;

  afterEach(() => {
    if (original === undefined) delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    else process.env.MERCADOPAGO_WEBHOOK_SECRET = original;
  });

  it('aceita aviso com a assinatura certa', () => {
    process.env.MERCADOPAGO_WEBHOOK_SECRET = SEGREDO;
    expect(
      gateway.avisoAutentico({
        assinatura: assinar('mp-1', 'req-1', '1730200000'),
        requestId: 'req-1',
        dataId: 'mp-1',
      }),
    ).toBe(true);
  });

  it('recusa aviso alterado', () => {
    process.env.MERCADOPAGO_WEBHOOK_SECRET = SEGREDO;
    expect(
      gateway.avisoAutentico({
        assinatura: assinar('mp-1', 'req-1', '1730200000'),
        requestId: 'req-1',
        dataId: 'mp-2',
      }),
    ).toBe(false);
  });

  it('sem segredo configurado, recusa tudo', () => {
    delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    expect(
      gateway.avisoAutentico({
        assinatura: assinar('mp-1', 'req-1', '1730200000'),
        requestId: 'req-1',
        dataId: 'mp-1',
      }),
    ).toBe(false);
  });

  it('sem token, não está configurado (usa o pagamento simulado)', () => {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
    delete process.env.MERCADOPAGO_ACCESS_TOKEN;
    expect(gateway.configurado()).toBe(false);
    if (token !== undefined) process.env.MERCADOPAGO_ACCESS_TOKEN = token;
  });
});
