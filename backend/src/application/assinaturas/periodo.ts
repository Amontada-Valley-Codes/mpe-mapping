/**
 * Cobrança no mesmo dia em que a assinatura foi ativada. Em meses
 * mais curtos (ex.: dia 31), cai no último dia do mês.
 */
function somarMeses(base: Date, meses: number): Date {
  const alvo = new Date(base);
  const dia = base.getUTCDate();
  alvo.setUTCDate(1);
  alvo.setUTCMonth(alvo.getUTCMonth() + meses);
  const ultimoDia = new Date(
    Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0),
  ).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimoDia));
  return alvo;
}

export type Periodicidade = 'MENSAL' | 'ANUAL';

/** Meses entre uma cobrança e a próxima. */
export const mesesDoCiclo = (p: Periodicidade) => (p === 'ANUAL' ? 12 : 1);

/** No anual, paga 10 mensalidades e leva 12 (2 meses grátis). */
export const MESES_PAGOS_NO_ANUAL = 10;

/** Valor de cada cobrança: a mensalidade, ou 10 mensalidades no anual. */
export const valorDoCiclo = (precoMensal: number, p: Periodicidade) =>
  p === 'ANUAL'
    ? Math.round(precoMensal * MESES_PAGOS_NO_ANUAL * 100) / 100
    : precoMensal;

/** Próxima cobrança: o primeiro "aniversário" do ciclo depois de agora. */
export function proximaCobranca(
  ativadaEm: Date,
  agora: Date,
  periodicidade: Periodicidade = 'MENSAL',
): Date {
  const passo = mesesDoCiclo(periodicidade);
  let meses = passo;
  let data = somarMeses(ativadaEm, meses);
  while (data <= agora) {
    meses += passo;
    data = somarMeses(ativadaEm, meses);
  }
  return data;
}
