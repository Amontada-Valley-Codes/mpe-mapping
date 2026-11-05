"use client";
import { useEffect, useState } from "react";

export type CeGeometry = typeof import("../../geo/ce-municipios");
export type CeMapCity = CeGeometry["CE_CITIES"][number];

/**
 * Contornos do Ceará (160 KB): só são baixados quando um mapa aparece, para
 * não pesar nas telas que não têm mapa.
 */
export function useCeGeometry() {
  const [geo, setGeo] = useState<CeGeometry | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    import("../../geo/ce-municipios")
      .then((module) => alive && setGeo(module))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  return { geo, failed };
}

/** Espaço do mapa enquanto os contornos ou os dados carregam. */
export function MapSkeleton() {
  return (
    <div
      role="status"
      aria-label="Carregando o mapa"
      className="h-[420px] animate-pulse rounded-xl bg-canvas"
    />
  );
}

/**
 * O mapa em SVG. Quem usa decide a cor de cada município e o que fazer ao
 * passar o mouse ou tocar; aqui só há desenho e contorno.
 */
export function CeSvg({
  geo,
  fillOf,
  highlighted,
  active,
  onHover,
  onPick,
  label,
}: {
  geo: CeGeometry;
  fillOf: (city: CeMapCity) => string;
  /** Municípios com contorno escuro fixo (o escolhido, os da comparação). */
  highlighted?: ReadonlySet<string>;
  /** Município em destaque (sob o mouse, tocado ou fixado). */
  active: string | null;
  /** Mouse entrou (ibge) ou saiu do mapa (null). */
  onHover: (ibge: string | null) => void;
  /** Clique ou toque: fixa o município. */
  onPick: (ibge: string) => void;
  /** Texto para leitores de tela: o que o mapa mostra. */
  label: string;
}) {
  const { width, height } = geo.CE_MAP_VIEWBOX;
  // Os contornos escuros vão por último, para os vizinhos não os esconderem.
  const rank = (ibge: string) =>
    ibge === active ? 2 : highlighted?.has(ibge) ? 1 : 0;
  const ordered = [...geo.CE_CITIES].sort(
    (a, b) => rank(a.ibge) - rank(b.ibge),
  );
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className="mx-auto h-auto w-full max-w-[420px]"
      // No toque o dedo "sai" ao levantar; só o mouse limpa a seleção.
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") onHover(null);
      }}
    >
      {ordered.map((city) => {
        const strong = city.ibge === active || !!highlighted?.has(city.ibge);
        return (
          <path
            key={city.ibge}
            d={city.d}
            fill={fillOf(city)}
            stroke={strong ? "#001e2d" : "#ffffff"}
            strokeWidth={strong ? 1.6 : 0.6}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            onPointerEnter={() => onHover(city.ibge)}
            onClick={() => onPick(city.ibge)}
          />
        );
      })}
    </svg>
  );
}
