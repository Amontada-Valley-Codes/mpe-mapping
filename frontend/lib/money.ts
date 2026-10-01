/**
 * Utilitários monetários do Atlas.
 *
 * Regra do ERS (Seção 17): valores monetários trafegam e são armazenados
 * como inteiro em centavos. O frontend nunca deve somar, multiplicar ou
 * comparar valores em reais usando ponto flutuante — apenas formatar
 * centavos para exibição.
 */

const formatadorBRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 2,
});

const formatadorBRLCompacto = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Formata um valor inteiro em centavos como moeda brasileira (R$ 1.234,56). */
export function formatarCentavos(centavos: number): string {
  if (!Number.isFinite(centavos)) {
    return formatadorBRL.format(0);
  }

  return formatadorBRL.format(centavos / 100);
}

/** Formata centavos em notação compacta (ex.: R$ 4,2 mi), útil em cards e eixos de gráfico. */
export function formatarCentavosCompacto(centavos: number): string {
  if (!Number.isFinite(centavos)) {
    return formatadorBRLCompacto.format(0);
  }

  return formatadorBRLCompacto.format(centavos / 100);
}

/** Converte um valor em reais (ex.: vindo de um formulário) para centavos inteiros, arredondando. */
export function reaisParaCentavos(reais: number): number {
  return Math.round(reais * 100);
}

/** Soma valores em centavos preservando precisão inteira. */
export function somarCentavos(...valores: number[]): number {
  return valores.reduce((acumulado, valor) => acumulado + Math.trunc(valor), 0);
}

/** Formata um percentual (0-100) com uma casa decimal, padrão pt-BR. */
export function formatarPercentual(percentual: number, casasDecimais = 1): string {
  if (!Number.isFinite(percentual)) {
    return "0%";
  }

  return `${percentual.toFixed(casasDecimais).replace(".", ",")}%`;
}
