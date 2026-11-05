import type { Opportunity } from "./types";

// Busca por palavra-chave no objeto e nos itens do edital, sem diferenciar
// acento nem maiúscula. Todas as palavras precisam aparecer em algum campo.

const fold = (c: string) =>
  c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const normalize = (s: string) => fold(s);

export function words(term: string) {
  return [...new Set(normalize(term).split(/\s+/).filter((w) => w.length > 0))];
}

export type Match = {
  /** Onde as palavras apareceram, na ordem de exibição. */
  fields: ("objeto" | "itens" | "órgão" | "cidade" | "número")[];
  /** Itens do edital que têm alguma das palavras. */
  items: string[];
};

export function matchOpportunity(o: Opportunity, term: string): Match | null {
  const ws = words(term);
  if (!ws.length) return { fields: [], items: [] };
  const has = (text: string) => {
    const n = normalize(text);
    return ws.some((w) => n.includes(w));
  };
  const all = normalize(
    [o.title, ...o.items.map((i) => i.name), o.agency, o.city, o.state, o.number].join(" "),
  );
  if (!ws.every((w) => all.includes(w))) return null;
  const items = o.items.map((i) => i.name).filter(has);
  const fields: Match["fields"] = [];
  if (has(o.title)) fields.push("objeto");
  if (items.length) fields.push("itens");
  if (has(o.agency)) fields.push("órgão");
  if (has(`${o.city} ${o.state}`)) fields.push("cidade");
  if (has(o.number)) fields.push("número");
  return { fields, items };
}

/**
 * Partes do texto marcando onde estão as palavras. A comparação ignora acento,
 * mas o texto devolvido é o original.
 */
export function highlight(text: string, term: string) {
  const ws = words(term);
  if (!ws.length) return [{ text, hit: false }];
  // Cada letra normalizada aponta para a posição dela no texto original.
  let folded = "";
  const origin: number[] = [];
  let at = 0;
  for (const c of text) {
    const f = fold(c);
    folded += f;
    for (let k = 0; k < f.length; k++) origin.push(at);
    at += c.length;
  }
  const marks = new Array<boolean>(text.length).fill(false);
  for (const w of ws) {
    let from = folded.indexOf(w);
    while (from !== -1) {
      const start = origin[from];
      const last = origin[from + w.length - 1];
      const end = last + String.fromCodePoint(text.codePointAt(last)!).length;
      for (let i = start; i < end; i++) marks[i] = true;
      from = folded.indexOf(w, from + 1);
    }
  }
  const parts: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const prev = parts.at(-1);
    if (prev && prev.hit === marks[i]) prev.text += text[i];
    else parts.push({ text: text[i], hit: marks[i] });
  }
  return parts;
}

/** "Encontramos "notebook" nos itens do edital: Notebook i5 8GB." */
export function matchReason(match: Match, term: string) {
  if (!match.fields.length) return null;
  const quoted = `"${term.trim()}"`;
  const where = match.fields
    .map((f) => (f === "itens" ? "itens do edital" : f))
    .join(", ")
    .replace(/, ([^,]*)$/, " e $1");
  const items = match.items.length
    ? `: ${match.items.slice(0, 3).join("; ")}${match.items.length > 3 ? ` e mais ${match.items.length - 3}` : ""}`
    : "";
  return `Encontramos ${quoted} em ${where}${items}.`;
}
