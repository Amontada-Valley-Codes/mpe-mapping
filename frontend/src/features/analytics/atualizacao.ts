const MESES = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

/** "2026-08" → "ago/2026". Valor fora do formato volta como veio. */
export function monthLabel(competencia: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(competencia);
  if (!m) return competencia;
  const mes = MESES[Number(m[2]) - 1];
  return mes ? `${mes}/${m[1]}` : competencia;
}

/**
 * Meses sem publicação ficam vazios, não viram zero. A API de dados devolve 0
 * para os meses depois da última carga; aqui eles voltam a ser "sem dado".
 */
export function emptyTrailingMonths<T extends { mes: string; valor_total: number | null }>(
  rows: T[],
): T[] {
  const ordered = [...rows].sort((a, b) => a.mes.localeCompare(b.mes));
  let last = -1;
  ordered.forEach((r, i) => {
    if ((r.valor_total ?? 0) > 0) last = i;
  });
  return ordered.filter((r, i) => i <= last || (r.valor_total ?? 0) > 0);
}
