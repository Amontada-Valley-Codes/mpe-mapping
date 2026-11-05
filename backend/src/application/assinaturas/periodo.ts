/**
 * Cobrança mensal no mesmo dia em que a assinatura foi ativada. Em meses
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

/** Próxima cobrança: o primeiro "aniversário" mensal depois de agora. */
export function proximaCobranca(ativadaEm: Date, agora: Date): Date {
  let meses = 1;
  let data = somarMeses(ativadaEm, meses);
  while (data <= agora) {
    meses += 1;
    data = somarMeses(ativadaEm, meses);
  }
  return data;
}
