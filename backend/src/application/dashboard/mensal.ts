import { MpeMappingAnaliseResponse } from '../../infrastructure/external/mpe-mapping/mpe-mapping.types';

/**
 * Uma linha da análise mensal. Formato novo (despesa paga): uma linha por mês
 * e grupo, com ano_mes e valor_pago. Formato antigo: mes e valor_total.
 */
type LinhaMensal = Record<string, unknown>;

const mesDa = (linha: LinhaMensal) =>
  String(linha.ano_mes ?? linha.mes ?? '');

const valorDa = (linha: LinhaMensal) => {
  const v = linha.valor_pago ?? linha.valor_total;
  return typeof v === 'number' ? v : 0;
};

/** A análise nova é uma lista; a antiga vinha em { data: [...] }. */
function linhas(resposta: MpeMappingAnaliseResponse): LinhaMensal[] | null {
  if (Array.isArray(resposta)) return resposta;
  const data = (resposta as { data?: unknown })?.data;
  return Array.isArray(data) ? (data as LinhaMensal[]) : null;
}

/** Total de cada mês (somando os grupos: porte, natureza...). */
function totaisPorMes(data: LinhaMensal[]): Map<string, number> {
  const totais = new Map<string, number>();
  for (const linha of data) {
    const mes = mesDa(linha);
    totais.set(mes, (totais.get(mes) ?? 0) + valorDa(linha));
  }
  return totais;
}

/**
 * Mês sem publicação fica vazio, não vira zero: os meses zerados do fim da
 * série saem da resposta. Um zero no meio da série continua.
 */
export function mesesSemPublicacaoVazios(
  resposta: MpeMappingAnaliseResponse,
): MpeMappingAnaliseResponse {
  const data = linhas(resposta);
  if (!data) return resposta;
  const totais = totaisPorMes(data);
  const comValor = [...totais]
    .filter(([, total]) => total > 0)
    .map(([mes]) => mes)
    .sort();
  const ultimo = comValor[comValor.length - 1];
  const ordenadas = [...data]
    .sort((a, b) => mesDa(a).localeCompare(mesDa(b)))
    .filter((linha) => ultimo !== undefined && mesDa(linha) <= ultimo);
  return Array.isArray(resposta) ? ordenadas : { ...resposta, data: ordenadas };
}

/** Último mês com valor publicado ("2026-08"), ou null se não houver. */
export function ultimaCompetencia(
  resposta: MpeMappingAnaliseResponse,
): string | null {
  const meses = [...totaisPorMes(linhas(resposta) ?? [])]
    .filter(([mes, total]) => total > 0 && /^\d{4}-\d{2}$/.test(mes))
    .map(([mes]) => mes)
    .sort();
  return meses.length ? meses[meses.length - 1] : null;
}
