import type {
  CodigoPlano,
  Plano,
  StripeDoPlano,
} from '../../domain/repositories/plano.repository';
import type { Periodicidade } from './periodo';

export const GATEWAY_ASSINATURA = Symbol('GATEWAY_ASSINATURA');

/** Falha ao falar com o Stripe. */
export class GatewayAssinaturaError extends Error {}

/** Estado atual de uma assinatura, sempre lido no Stripe (nunca do corpo do aviso). */
export type AssinaturaNoGateway = {
  id: string;
  clienteId: string;
  /** Status do Stripe: active, trialing, past_due, canceled, unpaid, paused, incomplete... */
  status: string;
  plano: CodigoPlano | null;
  periodicidade: Periodicidade;
  /** Valor de cada cobrança, em reais. */
  valor: number;
  fimDoPeriodo: Date;
  /** Cancelamento agendado para o fim do período (feito no portal). */
  cancelaNoFim: boolean;
  /** Id da assinatura no Atlas, gravado no checkout. */
  referencia: string | null;
};

/** Aviso do webhook com a assinatura digital já conferida. */
export type EventoDoGateway = {
  id: string;
  tipo: string;
  /** Assinatura a reler no Stripe, quando o evento fala de uma. */
  assinaturaId: string | null;
  /** Só no fim do checkout: liga o cliente do Stripe ao usuário. */
  checkout?: { usuarioId: string | null; clienteId: string };
};

export type PrecosNoGateway = {
  produtoId: string;
  mensalId: string;
  anualId: string;
};

export interface GatewayAssinatura {
  /** true quando há chave; sem ela, só fora de produção, o fluxo é simulado. */
  configurado(): boolean;

  criarCliente(input: {
    usuarioId: string;
    email: string;
    nome: string;
  }): Promise<string>;

  /** Página de pagamento do Stripe; devolve a URL. */
  abrirCheckout(input: {
    clienteId: string;
    precoId: string;
    usuarioId: string;
    assinaturaId: string;
    sucessoUrl: string;
    cancelaUrl: string;
  }): Promise<string>;

  /** Portal do cliente (cartão, faturas, ciclo, cancelamento); devolve a URL. */
  abrirPortal(input: {
    clienteId: string;
    configuracaoId: string;
    retornoUrl: string;
  }): Promise<string>;

  consultar(assinaturaId: string): Promise<AssinaturaNoGateway>;

  /** Confere a assinatura digital do aviso; null quando ela não confere. */
  lerEvento(
    corpo: Buffer,
    assinatura: string | undefined,
  ): EventoDoGateway | null;

  /** Cria os preços mensal e anual (10 mensalidades) do plano. */
  criarPrecos(input: {
    codigo: CodigoPlano;
    nome: string;
    produtoId: string | null;
    precoMensal: number;
  }): Promise<PrecosNoGateway>;

  /**
   * Portal deste plano: só deixa trocar entre o mensal e o anual dele.
   * Cria na primeira vez e atualiza nas seguintes; devolve o id.
   */
  salvarPortal(input: {
    configuracaoId: string | null;
    produtoId: string;
    mensalId: string;
    anualId: string;
  }): Promise<string>;

  /** Próximas cobranças com o preço novo, sem cobrar diferença agora. */
  trocarPreco(assinaturaId: string, precoId: string): Promise<void>;
}

/** Cria no Stripe os preços do valor informado e põe só eles no portal do plano. */
export async function precosNoStripe(
  gateway: GatewayAssinatura,
  plano: Plano,
  precoMensal: number,
): Promise<StripeDoPlano> {
  const precos = await gateway.criarPrecos({
    codigo: plano.codigo,
    nome: plano.nome,
    produtoId: plano.stripeProdutoId,
    precoMensal,
  });
  const portalId = await gateway.salvarPortal({
    configuracaoId: plano.stripePortalId,
    ...precos,
  });
  return { ...precos, portalId };
}
