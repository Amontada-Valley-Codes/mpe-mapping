type YearRow = { ano: number; valor_total: number | null };

const hasData = (r: YearRow) => (r.valor_total ?? 0) > 0;

/**
 * Ano em que o painel abre quando ninguém escolheu: o `current` (o último ano completo)
 * se a cidade tem compras nele; senão, o ano mais recente que tem. Sem a lista de anos
 * (ainda carregando ou sem nenhum ano com compras), fica o `current`.
 */
export function defaultYear(
  current: number | undefined,
  years: readonly YearRow[] | undefined,
): number | undefined {
  if (!years) return current;
  if (years.some((r) => r.ano === current && hasData(r))) return current;
  const latest = Math.max(0, ...years.filter(hasData).map((r) => r.ano));
  return latest > 0 ? latest : current;
}
