import type { OriginRecord } from "./gestor-contracts";

// Lógica do mapa "para onde foi o dinheiro": junta as linhas de
// `analise/origem-municipio` (uma por cidade-sede do fornecedor) aos
// municípios do mapa e separa o valor em cinco faixas de cor.

/** Do mais claro (menos valor) ao mais escuro (mais valor). */
export const MAP_COLORS = [
  "#dbe9ff",
  "#a9ccff",
  "#6aa7ff",
  "#1677ff",
  "#0b4fb3",
] as const;
/** Município do Ceará sem pagamento no recorte. */
export const MAP_EMPTY = "#e9eef3";

const norm = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();

export type MapCity = { ibge: string; name: string };
export type CityValue = {
  value: number;
  share: number;
  companies: number | null;
};

export type OriginMapData = {
  /** Valor por município do mapa (código IBGE). */
  byIbge: Map<string, CityValue>;
  /** Valor total pago no recorte (todas as linhas). */
  total: number;
  /** Parte do total que aparece no mapa (cidades do Ceará reconhecidas). */
  mapped: number;
  /** Valor de fora do Ceará ou sem cidade informada: não cabe no mapa. */
  outside: number;
  /** Valor de cidades do Ceará cujo nome não casou com nenhum município. */
  unmatched: number;
};

/**
 * Soma o valor pago a empresas de cada município do Ceará. O nome vem sem
 * código na API, então o casamento é por nome sem caixa e sem acento.
 */
export function originMapData(
  rows: OriginRecord[],
  cities: readonly MapCity[],
): OriginMapData {
  const ibgeByName = new Map(cities.map((c) => [norm(c.name), c.ibge]));
  const total = rows.reduce((sum, r) => sum + r.valor_total, 0);
  const sums = new Map<string, { value: number; companies: number | null }>();
  let outside = 0;
  let unmatched = 0;
  for (const row of rows) {
    const ibge =
      row.uf === "CE" && row.municipio
        ? ibgeByName.get(norm(row.municipio))
        : undefined;
    if (!ibge) {
      if (row.uf === "CE" && row.municipio) unmatched += row.valor_total;
      else outside += row.valor_total;
      continue;
    }
    const current = sums.get(ibge) ?? { value: 0, companies: null };
    current.value += row.valor_total;
    if (row.quantidade_empresas != null)
      current.companies = (current.companies ?? 0) + row.quantidade_empresas;
    sums.set(ibge, current);
  }
  const mapped = [...sums.values()].reduce((sum, s) => sum + s.value, 0);
  const byIbge = new Map<string, CityValue>();
  for (const [ibge, s] of sums)
    byIbge.set(ibge, {
      value: s.value,
      companies: s.companies,
      share: total > 0 ? (s.value / total) * 100 : 0,
    });
  return { byIbge, total, mapped, outside, unmatched };
}

export type MapScale = {
  /** Limite superior (exclusivo) das quatro primeiras faixas. */
  breaks: number[];
  /** Menor e maior valor de cada faixa que tem alguma cidade. */
  legend: { color: string; min: number; max: number }[];
  colorOf: (value: number | undefined) => string;
};

/**
 * Faixas por quantis: cada cor reúne cerca de um quinto das cidades com
 * pagamento. O valor é muito concentrado (a capital pesa mais que centenas de
 * cidades juntas), e uma escala linear deixaria o resto do mapa sem cor.
 */
export function mapScale(
  values: number[],
  { zeroIsValue = false }: { zeroIsValue?: boolean } = {},
): MapScale {
  // Em valores em reais, zero é "sem pagamento"; em percentuais (0 a 100),
  // 0% é um resultado de verdade e entra na faixa mais clara.
  const valid = (v: number) => (zeroIsValue ? v >= 0 : v > 0);
  const sorted = values.filter(valid).sort((a, b) => a - b);
  // Cada limite é o primeiro valor da faixa seguinte; só vale se separar de
  // verdade os valores (acima do menor e acima do limite anterior).
  const breaks: number[] = [];
  for (let i = 1; i < MAP_COLORS.length && sorted.length > 1; i += 1) {
    const at = sorted[Math.floor((i * sorted.length) / MAP_COLORS.length)];
    if (
      at > sorted[0] &&
      (breaks.length === 0 || at > breaks[breaks.length - 1])
    )
      breaks.push(at);
  }
  const classes = breaks.length + 1;
  // Com poucas faixas, espalha as cores pela rampa inteira: a maior cidade
  // sempre pega o tom mais escuro, e uma faixa só usa um azul forte.
  const colorOfClass = (index: number) =>
    MAP_COLORS[
      classes === 1
        ? MAP_COLORS.length - 2
        : Math.round((index * (MAP_COLORS.length - 1)) / (classes - 1))
    ];
  const classOf = (value: number) => {
    let index = 0;
    while (index < breaks.length && value >= breaks[index]) index += 1;
    return index;
  };
  const legend: MapScale["legend"] = [];
  for (let i = 0; i < classes; i += 1) {
    const inClass = sorted.filter((v) => classOf(v) === i);
    if (inClass.length)
      legend.push({
        color: colorOfClass(i),
        min: inClass[0],
        max: inClass[inClass.length - 1],
      });
  }
  return {
    breaks,
    legend,
    colorOf: (value) =>
      value !== undefined && valid(value)
        ? colorOfClass(classOf(value))
        : MAP_EMPTY,
  };
}
