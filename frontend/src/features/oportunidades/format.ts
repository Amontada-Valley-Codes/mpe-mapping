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
  if (o.status === "Encerrada" || days < 0)
    return { text: `Encerrada em ${fullDate(o.opening)}`, urgent: false, closed: true, days };
  if (days === 0) return { text: `Propostas até hoje · ${shortDate(o.opening)}`, urgent: true, closed: false, days };
  if (days === 1) return { text: `Propostas até amanhã · ${shortDate(o.opening)}`, urgent: true, closed: false, days };
  if (days <= 3)
    return { text: `Propostas até ${shortDate(o.opening)} · faltam ${days} dias`, urgent: true, closed: false, days };
  return { text: `Propostas até ${shortDate(o.opening)} (${days} dias)`, urgent: false, closed: false, days };
}

export const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export const place = (o: Opportunity) => `${o.city}/${o.state}`;

export function compatLabel(o: Opportunity) {
  if (o.compatibility === "Alta") return { text: "Compatibilidade alta", strong: true };
  if (o.compatibility) return { text: "Compatível", strong: false };
  return null;
}
