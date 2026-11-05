import type { MunicipalityShare } from "./gestor-contracts";
import { MAP_EMPTY, mapScale } from "./origin-map";
import { MIN_KNOWN_SIZE } from "./sizes";

// Lógica do mapa "quanto vai para micro e pequenas empresas": junta a
// participação de MPEs de cada município (`analise/municipio`) aos contornos
// e separa onde o porte das empresas ainda está em consulta.

/** Cor das cidades com despesa, mas porte ainda em consulta (bege, como os avisos). */
export const MAP_PENDING = "#f1dcb4";

export type MpeCityValue = {
  /** Valor pago pelo município no período. */
  value: number;
  /** Valor que foi para MPEs (ME, EPP e MEI). */
  mpeValue: number;
  /** % do valor para MPEs, de 0 a 100. Só vale quando `reliable`. */
  share: number;
  /** % do valor com porte conhecido, de 0 a 100. */
  known: number;
  /** false quando o porte conhecido é pouco: o % de MPEs não diz nada. */
  reliable: boolean;
};

export type MpeMapData = {
  /** Município (código IBGE) com despesa no período. */
  byIbge: Map<string, MpeCityValue>;
  /** Quantos têm porte conhecido o bastante para mostrar o %. */
  reliableCount: number;
  /** Quantos têm despesa, mas porte ainda em consulta. */
  pendingCount: number;
};

/** "2" e "002" são o mesmo município. */
const normCode = (code: string) =>
  /^\d+$/.test(code) ? code.padStart(3, "0") : code;

/**
 * `known` traz só o valor de empresas com porte conhecido. Se não vier (a
 * consulta falhou), nada é marcado como "em consulta": o mapa mostra o % da
 * fonte e a tela avisa que não conseguiu conferir.
 */
export function mpeMapData(
  all: MunicipalityShare[],
  known: MunicipalityShare[] | undefined,
  cities: readonly { ibge: string; code: string }[],
): MpeMapData {
  const ibgeByCode = new Map(cities.map((c) => [normCode(c.code), c.ibge]));
  const knownValue = new Map(
    (known ?? []).map((r) => [normCode(r.code), r.value]),
  );
  const byIbge = new Map<string, MpeCityValue>();
  let reliableCount = 0;
  let pendingCount = 0;
  for (const row of all) {
    const ibge = ibgeByCode.get(normCode(row.code));
    if (!ibge || !(row.value > 0) || row.share === null) continue;
    const knownPct = known
      ? Math.min(
          100,
          ((knownValue.get(normCode(row.code)) ?? 0) / row.value) * 100,
        )
      : 100;
    const reliable = knownPct >= MIN_KNOWN_SIZE;
    if (reliable) reliableCount += 1;
    else pendingCount += 1;
    byIbge.set(ibge, {
      value: row.value,
      mpeValue: row.mpeValue,
      share: row.share,
      known: knownPct,
      reliable,
    });
  }
  return { byIbge, reliableCount, pendingCount };
}

/** Os % de MPEs que entram nas faixas de cor (só os confiáveis). */
export const reliableShares = (data: MpeMapData) =>
  [...data.byIbge.values()].filter((c) => c.reliable).map((c) => c.share);

/** O que a cor do mapa mostra: parte para micro e pequenas empresas, ou valor pago. */
export type MapMetric = "share" | "value";

export type MapColors = {
  /** Cor do município (código IBGE). */
  fill: (ibge: string) => string;
  /** Faixas da legenda, da mais clara à mais escura. */
  legend: { color: string; min: number; max: number }[];
};

/**
 * Cores do mapa para a métrica escolhida. No percentual, só entram nas faixas
 * os municípios com porte conhecido; os outros ficam em bege. No valor pago o
 * porte não importa, então todo município com despesa recebe cor pelo valor.
 */
export function metricColors(data: MpeMapData, metric: MapMetric): MapColors {
  const cities = [...data.byIbge.values()];
  if (metric === "value") {
    const scale = mapScale(cities.map((c) => c.value));
    return {
      legend: scale.legend,
      fill: (ibge) => scale.colorOf(data.byIbge.get(ibge)?.value),
    };
  }
  const scale = mapScale(reliableShares(data), { zeroIsValue: true });
  return {
    legend: scale.legend,
    fill: (ibge) => {
      const city = data.byIbge.get(ibge);
      if (!city) return MAP_EMPTY;
      return city.reliable ? scale.colorOf(city.share) : MAP_PENDING;
    },
  };
}
