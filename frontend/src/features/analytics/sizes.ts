import type { SizeRecord } from "./public-contracts";

// Porte da empresa: nome por extenso e cor fixa em todo o Atlas.
// A cor acompanha o porte, nunca a posição no gráfico.
const META: Record<string, { label: string; short: string; color: string }> = {
  ME: { label: "Microempresas (ME)", short: "ME", color: "#1677ff" },
  EPP: {
    label: "Empresas de pequeno porte (EPP)",
    short: "EPP",
    color: "#0c9aa3",
  },
  DEMAIS: { label: "Demais empresas", short: "Demais", color: "#c47f0a" },
  "NÃO INFORMADO": {
    label: "Porte não informado",
    short: "Não informado",
    color: "#9aa9b8",
  },
};
const ORDER = Object.keys(META);

export function sizeMeta(label: string) {
  return META[label] ?? { label, short: label, color: "#9aa9b8" };
}

export function sortSizes(rows: SizeRecord[]) {
  const rank = (label: string) => {
    const index = ORDER.indexOf(label);
    return index === -1 ? ORDER.length : index;
  };
  return [...rows].sort((a, b) => rank(a.label) - rank(b.label));
}

/** Participação de ME + EPP no total das linhas, de 0 a 100. */
export function mpeShare(rows: SizeRecord[] | undefined): number | null {
  if (!rows?.length) return null;
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const mpe = rows
    .filter((row) => row.label === "ME" || row.label === "EPP")
    .reduce((sum, row) => sum + row.value, 0);
  if (!(total > 0) || !rows.some((r) => r.label === "ME" || r.label === "EPP"))
    return null;
  return (mpe / total) * 100;
}

/** Distribui 100 pontos entre as linhas (maiores restos), para o gráfico de pontos. */
export function toHundred(rows: SizeRecord[]): number[] {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (!(total > 0)) return rows.map(() => 0);
  const exact = rows.map((row) => (row.value / total) * 100);
  const base = exact.map(Math.floor);
  let left = 100 - base.reduce((sum, n) => sum + n, 0);
  const byRemainder = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest);
  for (const { index } of byRemainder) {
    if (left <= 0) break;
    base[index] += 1;
    left -= 1;
  }
  return base;
}

export const percent = (value: number) =>
  value.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }) + "%";

const compact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 2,
});
/** "R$ 2,02 bi": valor abreviado para leitura rápida. */
export const compactCurrency = (value: number) => compact.format(value);

/** Parte do valor com porte conhecido (ME, EPP ou demais), de 0 a 100; null sem valor. */
export function knownSizeShare(rows: SizeRecord[] | undefined): number | null {
  if (!rows?.length) return null;
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (!(total > 0)) return null;
  const known = rows
    .filter((row) => row.label !== "NÃO INFORMADO")
    .reduce((sum, row) => sum + row.value, 0);
  return (known / total) * 100;
}

/**
 * Abaixo disto, a divisão por porte não diz nada (o cadastro das empresas
 * ainda não foi consultado): a tela avisa em vez de mostrar "ME 0%".
 */
export const MIN_KNOWN_SIZE = 50;

export function sizeUnknown(rows: SizeRecord[] | undefined) {
  const known = knownSizeShare(rows);
  return known !== null && known < MIN_KNOWN_SIZE;
}
