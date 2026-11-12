/**
 * Rotas chamadas por serviços externos (não pelo navegador): não mandam
 * Origin nem token CSRF. Cada uma confere a própria autenticidade (ex.: o
 * webhook do Stripe valida a assinatura digital do aviso).
 */
const ROTAS_EXTERNAS = new Set(['/api/v1/webhooks/stripe']);

export function ehRotaExterna(url: string): boolean {
  return ROTAS_EXTERNAS.has(url.split('?', 1)[0]);
}
