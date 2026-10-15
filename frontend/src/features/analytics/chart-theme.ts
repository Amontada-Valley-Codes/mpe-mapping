// Aparência única dos gráficos do Atlas.
// Ordem fixa de cores, validada para daltonismo sobre fundo branco.
export const SERIES = ["#1677ff", "#0c9aa3", "#c47f0a", "#5b6fd6"] as const;
export const NEUTRAL = "#9aa9b8";
export const GRID = "#e3eaf1";
export const axisTick = { fontSize: 14, fill: "#4a6072" } as const;
export const tooltipStyle = {
  borderRadius: 10,
  border: "1px solid #dce5ed",
  fontSize: 13,
  color: "#001e2d",
  boxShadow: "0 8px 24px -12px rgb(0 30 45 / 0.3)",
} as const;
export const compactNumber = (value: number) =>
  Intl.NumberFormat("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);

const MONTHS = "jan fev mar abr mai jun jul ago set out nov dez".split(" ");
/** "2025-03" vira "mar/25"; outros rótulos passam sem alteração. */
export function monthLabel(value: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return value;
  return `${MONTHS[Number(match[2]) - 1] ?? match[2]}/${match[1].slice(2)}`;
}
export const isTimeLabel = (value: string) => /^\d{4}(-\d{2})?$/.test(value);
