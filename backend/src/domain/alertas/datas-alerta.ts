/** Fuso em que o PNCP informa as datas e em que os prazos são contados. */
export const FUSO_ALERTAS = 'America/Fortaleza';

// Fortaleza não tem horário de verão desde 2019, então o deslocamento é fixo.
const DESLOCAMENTO_FORTALEZA = '-03:00';

const DIA_EM_MS = 86_400_000;

const TEM_FUSO = /(?:[zZ]|[+-]\d{2}:?\d{2})$/;

const formatadorDeDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO_ALERTAS,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Converte a data do PNCP em instante. O PNCP manda "2026-10-01T14:54:02.000"
 * sem fuso: lemos como horário de Fortaleza. Se a data já trouxer fuso, ele vale.
 */
export function paraInstante(dataHora: string): Date {
  const texto = dataHora.trim();

  const instante = new Date(
    TEM_FUSO.test(texto) ? texto : `${texto}${DESLOCAMENTO_FORTALEZA}`,
  );

  if (Number.isNaN(instante.getTime())) {
    throw new RangeError(`Data inválida: "${dataHora}".`);
  }

  return instante;
}

/** Dia de calendário em Fortaleza, no formato AAAA-MM-DD. */
export function diaCivil(instante: Date): string {
  return formatadorDeDia.format(instante);
}

/** Quantos dias de calendário vão de `de` até `ate` (negativo se `ate` for antes). */
export function diferencaEmDias(de: Date, ate: Date): number {
  const inicio = Date.parse(`${diaCivil(de)}T00:00:00Z`);
  const fim = Date.parse(`${diaCivil(ate)}T00:00:00Z`);

  return Math.round((fim - inicio) / DIA_EM_MS);
}
