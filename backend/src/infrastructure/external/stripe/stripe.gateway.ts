import Stripe from 'stripe';

import {
  GatewayAssinaturaError,
  type AssinaturaNoGateway,
  type EventoDoGateway,
  type GatewayAssinatura,
  type PrecosNoGateway,
} from '../../../application/assinaturas/gateway-assinatura';
import { MESES_PAGOS_NO_ANUAL } from '../../../application/assinaturas/periodo';
import type { CodigoPlano } from '../../../domain/repositories/plano.repository';

export type ConfigStripe = {
  /** sk_test_... fora de produção, sk_live_/rk_live_ em produção. */
  secretKey?: string;
  /** whsec_...: confere a assinatura digital dos webhooks. */
  webhookSecret?: string;
};

const PLANOS: readonly string[] = ['GESTOR', 'EMPRESA'];

/** Cores e fonte do Atlas na página de pagamento (o resto vem do painel do Stripe). */
export const MARCA_NO_CHECKOUT = {
  display_name: 'Atlas',
  background_color: '#f4f7fa',
  button_color: '#001e2d',
  border_style: 'rounded',
  font_family: 'inter',
} as const;

/** Título do portal do cliente. */
export const TITULO_DO_PORTAL = 'Atlas · Gerencie a sua assinatura';

const idDe = (valor: string | { id: string }) =>
  typeof valor === 'string' ? valor : valor.id;

/** Assinatura de uma fatura. Na API atual ela fica em parent.subscription_details. */
export function assinaturaDaFatura(fatura: Stripe.Invoice): string | null {
  const assinatura = fatura.parent?.subscription_details?.subscription;

  return assinatura ? idDe(assinatura) : null;
}

/** Os cinco eventos do material; os outros só são confirmados. */
export function eventoDoStripe(evento: Stripe.Event): EventoDoGateway {
  const base = { id: evento.id, tipo: evento.type, assinaturaId: null };

  switch (evento.type) {
    case 'checkout.session.completed': {
      const sessao = evento.data.object;

      if (
        sessao.mode !== 'subscription' ||
        !sessao.subscription ||
        !sessao.customer
      )
        return base;

      return {
        ...base,
        assinaturaId: idDe(sessao.subscription),
        checkout: {
          usuarioId: sessao.client_reference_id,
          clienteId: idDe(sessao.customer),
        },
      };
    }

    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return { ...base, assinaturaId: evento.data.object.id };

    case 'invoice.paid':
    case 'invoice.payment_failed':
      return { ...base, assinaturaId: assinaturaDaFatura(evento.data.object) };

    default:
      return base;
  }
}

export class StripeGateway implements GatewayAssinatura {
  private readonly stripe: Stripe | null;

  constructor(private readonly config: ConfigStripe) {
    this.stripe = config.secretKey ? new Stripe(config.secretKey) : null;
  }

  configurado(): boolean {
    return this.stripe !== null;
  }

  // Erro do Stripe vira GatewayAssinaturaError: o serviço responde 502 e nada muda.
  private async chamar<T>(acao: (stripe: Stripe) => Promise<T>): Promise<T> {
    if (!this.stripe) throw new GatewayAssinaturaError('Stripe sem chave.');

    try {
      return await acao(this.stripe);
    } catch (erro) {
      if (erro instanceof Stripe.errors.StripeError)
        throw new GatewayAssinaturaError(erro.message);
      throw erro;
    }
  }

  criarCliente(input: {
    usuarioId: string;
    email: string;
    nome: string;
  }): Promise<string> {
    return this.chamar(async (stripe) => {
      // A chave de idempotência evita um segundo cliente num clique duplo.
      const cliente = await stripe.customers.create(
        {
          email: input.email,
          name: input.nome,
          metadata: { usuarioId: input.usuarioId },
        },
        { idempotencyKey: `cliente-${input.usuarioId}` },
      );

      return cliente.id;
    });
  }

  abrirCheckout(input: {
    clienteId: string;
    precoId: string;
    usuarioId: string;
    assinaturaId: string;
    sucessoUrl: string;
    cancelaUrl: string;
  }): Promise<string> {
    return this.chamar(async (stripe) => {
      const sessao = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer: input.clienteId,
        line_items: [{ price: input.precoId, quantity: 1 }],
        success_url: input.sucessoUrl,
        cancel_url: input.cancelaUrl,
        client_reference_id: input.usuarioId,
        locale: 'pt-BR',
        // Só cartão. payment_method_types foi removido da API (Endive) e daria 400.
        allowed_payment_method_types: ['card'],
        branding_settings: MARCA_NO_CHECKOUT,
        subscription_data: {
          metadata: {
            usuarioId: input.usuarioId,
            assinaturaId: input.assinaturaId,
          },
        },
      });

      if (!sessao.url)
        throw new GatewayAssinaturaError(
          'O Stripe não devolveu a URL do Checkout.',
        );

      return sessao.url;
    });
  }

  abrirPortal(input: {
    clienteId: string;
    configuracaoId: string;
    retornoUrl: string;
  }): Promise<string> {
    return this.chamar(async (stripe) => {
      const sessao = await stripe.billingPortal.sessions.create({
        customer: input.clienteId,
        configuration: input.configuracaoId,
        return_url: input.retornoUrl,
        locale: 'pt-BR',
      });

      return sessao.url;
    });
  }

  consultar(assinaturaId: string): Promise<AssinaturaNoGateway> {
    return this.chamar(async (stripe) => {
      const assinatura = await stripe.subscriptions.retrieve(assinaturaId);
      const item = assinatura.items.data[0];
      const plano = item.price.metadata?.plano ?? '';

      return {
        id: assinatura.id,
        clienteId: idDe(assinatura.customer),
        status: assinatura.status,
        plano: PLANOS.includes(plano) ? (plano as CodigoPlano) : null,
        periodicidade:
          item.price.recurring?.interval === 'year' ? 'ANUAL' : 'MENSAL',
        valor: (item.price.unit_amount ?? 0) / 100,
        // Desde a versão Basil, o fim do período fica no item, não na assinatura.
        fimDoPeriodo: new Date(item.current_period_end * 1000),
        cancelaNoFim:
          assinatura.cancel_at_period_end || assinatura.cancel_at !== null,
        referencia: assinatura.metadata?.assinaturaId ?? null,
      };
    });
  }

  lerEvento(
    corpo: Buffer,
    assinatura: string | undefined,
  ): EventoDoGateway | null {
    if (!this.stripe || !assinatura || !this.config.webhookSecret) return null;

    try {
      // Confere a assinatura sobre os bytes exatos do corpo e rejeita aviso velho.
      return eventoDoStripe(
        this.stripe.webhooks.constructEvent(
          corpo,
          assinatura,
          this.config.webhookSecret,
        ),
      );
    } catch {
      return null;
    }
  }

  criarPrecos(input: {
    codigo: CodigoPlano;
    nome: string;
    produtoId: string | null;
    precoMensal: number;
  }): Promise<PrecosNoGateway> {
    return this.chamar(async (stripe) => {
      const produtoId =
        input.produtoId ??
        (
          await stripe.products.create(
            {
              name: `Atlas · ${input.nome}`,
              metadata: { plano: input.codigo },
            },
            { idempotencyKey: `produto-${input.codigo}` },
          )
        ).id;

      const centavos = Math.round(input.precoMensal * 100);

      // O plano vai no metadata do preço: é por ele que o webhook sabe o plano.
      const criar = (intervalo: 'month' | 'year', valor: number) =>
        stripe.prices.create(
          {
            product: produtoId,
            currency: 'brl',
            unit_amount: valor,
            recurring: { interval: intervalo },
            metadata: { plano: input.codigo },
          },
          { idempotencyKey: `preco-${produtoId}-${intervalo}-${valor}` },
        );

      const [mensal, anual] = await Promise.all([
        criar('month', centavos),
        criar('year', centavos * MESES_PAGOS_NO_ANUAL),
      ]);

      return { produtoId, mensalId: mensal.id, anualId: anual.id };
    });
  }

  salvarPortal(input: {
    configuracaoId: string | null;
    produtoId: string;
    mensalId: string;
    anualId: string;
  }): Promise<string> {
    return this.chamar(async (stripe) => {
      const features = {
        payment_method_update: { enabled: true },
        invoice_history: { enabled: true },
        // Cancela no fim do período: o cliente fica com o que já pagou.
        subscription_cancel: { enabled: true, mode: 'at_period_end' as const },
        subscription_update: {
          enabled: true,
          default_allowed_updates: ['price' as const],
          products: [
            {
              product: input.produtoId,
              prices: [input.mensalId, input.anualId],
            },
          ],
        },
      };

      const configuracao = input.configuracaoId
        ? await stripe.billingPortal.configurations.update(
            input.configuracaoId,
            { features, business_profile: { headline: TITULO_DO_PORTAL } },
          )
        : await stripe.billingPortal.configurations.create({
            features,
            business_profile: { headline: TITULO_DO_PORTAL },
          });

      return configuracao.id;
    });
  }

  trocarPreco(assinaturaId: string, precoId: string): Promise<void> {
    return this.chamar(async (stripe) => {
      const assinatura = await stripe.subscriptions.retrieve(assinaturaId);
      const item = assinatura.items.data[0];

      if (item.price.id === precoId) return;

      await stripe.subscriptions.update(assinaturaId, {
        items: [{ id: item.id, price: precoId }],
        proration_behavior: 'none',
      });
    });
  }
}
