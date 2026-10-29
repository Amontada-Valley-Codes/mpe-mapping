import { MpeMappingAnaliseResponse } from '../../infrastructure/external/mpe-mapping/mpe-mapping.types';

type LinhaMensal = { mes?: unknown; valor_total?: unknown } & Record<
  string,
  unknown
>;

const valor = (linha: LinhaMensal) =>
  typeof linha.valor_total === 'number' ? linha.valor_total : 0;

function linhas(resposta: MpeMappingAnaliseResponse): LinhaMensal[] | null {
  const data = resposta?.data;
  return Array.isArray(data) ? (data as LinhaMensal[]) : null;
}

/**
 * A API de dados devolve 0 para os meses depois da última carga (em 2026, de
 * setembro a dezembro). Mês sem publicação fica vazio, não vira zero: esses
 * meses do fim da série saem da resposta. Um zero no meio da série continua.
 */
export function mesesSemPublicacaoVazios(
  resposta: MpeMappingAnaliseResponse,
): MpeMappingAnaliseResponse {
  const data = linhas(resposta);
  if (!data) return resposta;
  const ordenadas = [...data].sort((a, b) =>
    String(a.mes).localeCompare(String(b.mes)),
  );
  let ultima = -1;
  ordenadas.forEach((linha, i) => {
    if (valor(linha) > 0) ultima = i;
  });
  return { ...resposta, data: ordenadas.slice(0, ultima + 1) };
}

/** Último mês com valor publicado ("2026-08"), ou null se não houver. */
export function ultimaCompetencia(
  resposta: MpeMappingAnaliseResponse,
): string | null {
  const data = linhas(resposta) ?? [];
  const meses = data
    .filter((l) => valor(l) > 0 && typeof l.mes === 'string')
    .map((l) => l.mes as string)
    .filter((mes) => /^\d{4}-\d{2}$/.test(mes))
    .sort();
  return meses.length ? meses[meses.length - 1] : null;
}
