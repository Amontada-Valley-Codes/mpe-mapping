// Mesmas regras do backend (application/planos/regras-preco.ts), usadas para
// mostrar ao admin o que vai acontecer antes de confirmar e no modo de exemplo.

/** PROVISÓRIO: prazo do aviso por e-mail antes do aumento para quem já assina. */
export const AVISO_AUMENTO_DIAS = 30;
export const PRECO_MINIMO = 1;
export const PRECO_MAXIMO = 10_000;

export type CodigoPlano = "GESTOR" | "EMPRESA";

export type PlanoPublico = {
  codigo: CodigoPlano;
  nome: string;
  precoMensal: number;
};

/** "54,90", "54.9" ou "R$ 54,90" → 54.9; null se não for um preço válido. */
export function parsePrice(input: string): number | null {
  const clean = input.replace(/R\$\s?/i, "").replace(/\s/g, "");
  const normalized = clean.includes(",")
    ? clean.replace(/\./g, "").replace(",", ".")
    : clean;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value >= PRECO_MINIMO && value <= PRECO_MAXIMO ? value : null;
}

/** O que acontece com cada grupo de cliente quando o preço muda. */
export function priceChangeEffect(atual: number, novo: number, hoje = new Date()) {
  const de = Math.round(atual * 100);
  const para = Math.round(novo * 100);
  if (de === para) return null;
  if (para < de)
    return {
      tipo: "REDUCAO" as const,
      novos: "Pagam o preço novo a partir de agora.",
      atuais: "Pagam o preço novo a partir de agora, sem aviso.",
      aplicaAssinantesEm: hoje,
    };
  const em = new Date(hoje.getTime() + AVISO_AUMENTO_DIAS * 86_400_000);
  return {
    tipo: "AUMENTO" as const,
    novos: "Pagam o preço novo a partir de agora.",
    atuais: `Recebem um aviso por e-mail e passam a pagar o preço novo na primeira cobrança depois de ${em.toLocaleDateString("pt-BR")} (${AVISO_AUMENTO_DIAS} dias).`,
    aplicaAssinantesEm: em,
  };
}
