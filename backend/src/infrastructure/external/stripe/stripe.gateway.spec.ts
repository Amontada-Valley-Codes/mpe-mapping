import Stripe from 'stripe';

import { StripeGateway } from './stripe.gateway';

const segredo = 'whsec_teste_123';
const gateway = new StripeGateway({
  secretKey: 'sk_test_x',
  webhookSecret: segredo,
});
const sdk = new Stripe('sk_test_x');

/** Monta um aviso como o Stripe manda: corpo bruto e o cabeçalho assinado. */
function aviso(tipo: string, objeto: object, chave = segredo) {
  const corpo = JSON.stringify({
    id: 'evt_1',
    object: 'event',
    type: tipo,
    data: { object: objeto },
  });
  return {
    corpo: Buffer.from(corpo),
    assinatura: sdk.webhooks.generateTestHeaderString({
      payload: corpo,
      secret: chave,
    }),
  };
}

describe('StripeGateway.lerEvento', () => {
  it('fim do checkout traz a assinatura, o usuário e o cliente', () => {
    const { corpo, assinatura } = aviso('checkout.session.completed', {
      object: 'checkout.session',
      mode: 'subscription',
      subscription: 'sub_1',
      customer: 'cus_1',
      client_reference_id: 'u1',
    });

    expect(gateway.lerEvento(corpo, assinatura)).toEqual({
      id: 'evt_1',
      tipo: 'checkout.session.completed',
      assinaturaId: 'sub_1',
      checkout: { usuarioId: 'u1', clienteId: 'cus_1' },
    });
  });

  it('fatura: a assinatura vem de parent.subscription_details (API atual)', () => {
    const { corpo, assinatura } = aviso('invoice.payment_failed', {
      object: 'invoice',
      parent: { subscription_details: { subscription: 'sub_9' } },
    });

    expect(gateway.lerEvento(corpo, assinatura)?.assinaturaId).toBe('sub_9');
  });

  it('mudança de assinatura usa o id do próprio objeto', () => {
    const { corpo, assinatura } = aviso('customer.subscription.deleted', {
      object: 'subscription',
      id: 'sub_2',
    });

    expect(gateway.lerEvento(corpo, assinatura)?.assinaturaId).toBe('sub_2');
  });

  it('evento que não tratamos é confirmado sem assinatura para reler', () => {
    const { corpo, assinatura } = aviso('customer.created', {
      object: 'customer',
      id: 'cus_1',
    });

    expect(gateway.lerEvento(corpo, assinatura)).toEqual({
      id: 'evt_1',
      tipo: 'customer.created',
      assinaturaId: null,
    });
  });

  it('recusa aviso sem assinatura, com outro segredo ou com corpo alterado', () => {
    const { corpo, assinatura } = aviso('invoice.paid', {
      object: 'invoice',
      parent: null,
    });
    const falso = aviso('invoice.paid', { object: 'invoice' }, 'whsec_outro');

    expect(gateway.lerEvento(corpo, undefined)).toBeNull();
    expect(gateway.lerEvento(falso.corpo, falso.assinatura)).toBeNull();
    expect(
      gateway.lerEvento(
        Buffer.from(corpo.toString().replace('invoice', 'xnvoice')),
        assinatura,
      ),
    ).toBeNull();
  });

  it('sem segredo do webhook configurado, nenhum aviso é aceito', () => {
    const semSegredo = new StripeGateway({ secretKey: 'sk_test_x' });
    const { corpo, assinatura } = aviso('invoice.paid', { object: 'invoice' });

    expect(semSegredo.lerEvento(corpo, assinatura)).toBeNull();
  });
});
