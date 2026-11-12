import type { Opportunity } from "./types";

// Textos e cores comuns das telas de oportunidades (modelo v2).

const DAY = 86_400_000;

/** Dias inteiros de hoje até a data (negativo = já passou). */
export function daysUntil(isoDate: string, today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = isoDate.split("-").map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - start.getTime()) / DAY);
}

/** "15/10" e "15/10/2026". */
export const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const fullDate = (iso: string) =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const monthShort = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];

/** Prazo para envio de propostas (data de abertura da sessão), com destaque quando faltam até 3 dias. */
export function deadline(o: Opportunity, today = new Date()) {
  const days = daysUntil(o.opening, today);
  // No último dia, com a hora informada, o prazo acaba nessa hora e não à meia-noite.
  const passou = days === 0 && !!o.closingTime && hhmm(today) >= o.closingTime;
  if (passou)
    return { text: `Encerrada hoje às ${o.closingTime}`, urgent: false, closed: true, days };
  if (o.status === "Encerrada" || days < 0)
    return { text: `Encerrada em ${fullDate(o.opening)}`, urgent: false, closed: true, days };
  if (days === 0) return { text: `Propostas até hoje · ${shortDate(o.opening)}`, urgent: true, closed: false, days };
  if (days === 1) return { text: `Propostas até amanhã · ${shortDate(o.opening)}`, urgent: true, closed: false, days };
  if (days <= 3)
    return { text: `Propostas até ${shortDate(o.opening)} · faltam ${days} dias`, urgent: true, closed: false, days };
  return { text: `Propostas até ${shortDate(o.opening)} (${days} dias)`, urgent: false, closed: false, days };
}

const hhmm = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** "10/11/2026 às 08:00", ou só a data quando a fonte não informa a hora. */
export const closingLabel = (o: Opportunity) =>
  `${fullDate(o.opening)}${o.closingTime ? ` às ${o.closingTime}` : ""}`;

export const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export const place = (o: Opportunity) => `${o.city}/${o.state}`;

export function compatLabel(o: Opportunity) {
  if (o.compatibility === "Alta") return { text: "Compatibilidade alta", strong: true };
  if (o.compatibility) return { text: "Compatível", strong: false };
  return null;
}

/** Faixas do filtro de valor estimado; valor 0 é "não informado" e não entra em nenhuma. */
export const FAIXAS = [
  { value: "ate-80-mil", label: "Até R$ 80 mil", has: (v: number) => v > 0 && v <= 80_000 },
  { value: "ate-1-mi", label: "R$ 80 mil a R$ 1 milhão", has: (v: number) => v > 80_000 && v <= 1_000_000 },
  { value: "acima-1-mi", label: "Acima de R$ 1 milhão", has: (v: number) => v > 1_000_000 },
];

const UF: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará",
  DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão",
  MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará",
  PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima",
  SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
};
/** "CE" → "Ceará"; sigla desconhecida volta como veio. */
export const ufName = (uf: string) => UF[uf.toUpperCase()] ?? uf;
