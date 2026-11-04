"use client";
import { useMemo, useState } from "react";
import { currency } from "@/shared/config/product";
import { int, money, pct } from "../../gestor-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import {
  MAP_PENDING,
  mpeMapData,
  reliableShares,
  type MpeMapData,
} from "../../mpe-map";
import { MAP_EMPTY, mapScale } from "../../origin-map";
import type { PublicFilters } from "../../public-contracts";
import {
  CeSvg,
  MapSkeleton,
  useCeGeometry,
  type CeGeometry,
} from "./CeMapBase";
import { Loadable } from "./ui";

/**
 * Mapa do Ceará colorido pela parte do valor pago que cada prefeitura destina
 * a micro e pequenas empresas. Passar o mouse (ou tocar) mostra os números.
 */
export function MpeShareMap({
  period,
}: {
  /** Só o período vale: o mapa sempre mostra o estado inteiro. */
  period: PublicFilters;
}) {
  const filters = { ...period, municipality: "" };
  const all = useGestorQuery("municipios", filters);
  const known = useGestorQuery("municipiosPorteConhecido", filters);
  const { geo, failed } = useCeGeometry();

  if (failed)
    return (
      <p role="alert" className="rounded-xl bg-canvas p-5 text-[15px]">
        Não foi possível carregar o mapa. A tabela de comparação continua
        funcionando.
      </p>
    );

  return (
    <Loadable
      query={all}
      label="o mapa de participação por município"
      height="h-[420px]"
      isEmpty={(rows) => !rows.some((r) => r.value > 0)}
      emptyText="Nenhum município teve despesa paga neste período. Tente um período maior."
    >
      {(rows) =>
        !geo || known.isPending ? (
          <MapSkeleton />
        ) : (
          <MapBody
            geo={geo}
            data={mpeMapData(rows, known.data, geo.CE_CITIES)}
            knownFailed={known.isError}
          />
        )
      }
    </Loadable>
  );
}

function MapBody({
  geo,
  data,
  knownFailed,
}: {
  geo: CeGeometry;
  data: MpeMapData;
  knownFailed: boolean;
}) {
  // O mouse só pré-visualiza; o clique (ou toque) fixa a cidade, para dar
  // tempo de chegar ao botão de adicionar sem ele sumir.
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const active = hover ?? pinned;
  const scale = useMemo(
    () => mapScale(reliableShares(data), { zeroIsValue: true }),
    [data],
  );
  const fillOf = (ibge: string) => {
    const city = data.byIbge.get(ibge);
    if (!city) return MAP_EMPTY;
    return city.reliable ? scale.colorOf(city.share) : MAP_PENDING;
  };

  const shown = active ? geo.CE_CITIES.find((c) => c.ibge === active) : null;
  const shownValue = active ? data.byIbge.get(active) : undefined;
  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <CeSvg
        geo={geo}
        label={`Mapa do Ceará: parte do valor pago a micro e pequenas empresas em cada um dos ${int(data.byIbge.size)} municípios com despesa no período.`}
        fillOf={(city) => fillOf(city.ibge)}
        active={active}
        onHover={setHover}
        onPick={setPinned}
      />

      <div className="flex min-w-0 flex-col gap-5">
        <div
          aria-live="polite"
          className="min-h-[104px] rounded-xl bg-tint px-4 py-3 text-[15px] text-ink"
        >
          {shown ? (
            <>
              <p className="text-base font-bold">{shown.label}</p>
              {!shownValue ? (
                <p className="mt-1 text-muted-foreground">
                  Sem despesa paga neste período.
                </p>
              ) : shownValue.reliable ? (
                <p className="mt-1">
                  <strong>{pct(shownValue.share)}</strong> do valor pago foi
                  para micro e pequenas empresas ·{" "}
                  <span title={currency(shownValue.mpeValue)}>
                    {money(shownValue.mpeValue)}
                  </span>{" "}
                  de{" "}
                  <span title={currency(shownValue.value)}>
                    {money(shownValue.value)}
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-muted-foreground">
                  O porte das empresas ainda está em consulta: só{" "}
                  {pct(shownValue.known)} do valor tem o porte conhecido.
                  Mostrar o percentual agora passaria a ideia errada.
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">
              Passe o mouse (ou toque) sobre uma cidade para ver quanto foi para
              micro e pequenas empresas.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">
            Parte do valor pago a micro e pequenas empresas
          </p>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {scale.legend.map((band) => (
              <li key={band.color} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="inline-block size-4 rounded-sm border border-line"
                  style={{ background: band.color }}
                />
                <span className="tabular-nums">
                  {pct(band.min) === pct(band.max)
                    ? pct(band.min)
                    : `${pct(band.min)} a ${pct(band.max)}`}
                </span>
              </li>
            ))}
            {data.pendingCount > 0 && (
              <li className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="inline-block size-4 rounded-sm border border-line"
                  style={{ background: MAP_PENDING }}
                />
                <span>Porte em consulta</span>
              </li>
            )}
            <li className="flex items-center gap-2">
              <span
                aria-hidden
                className="inline-block size-4 rounded-sm border border-line"
                style={{ background: MAP_EMPTY }}
              />
              <span>Sem despesa</span>
            </li>
          </ul>
          <p className="text-sm text-muted-foreground">
            Cada cor reúne cerca de um quinto das cidades. MEI conta como micro
            e pequena empresa; o porte é o do cadastro atual das empresas.
          </p>
        </div>

        {data.pendingCount > 0 && (
          <p
            role="note"
            className="rounded-xl bg-[#fff4e5] px-4 py-3 text-sm text-[#5c3a00]"
          >
            Em {int(data.pendingCount)}{" "}
            {data.pendingCount === 1 ? "município" : "municípios"}, o porte das
            empresas ainda está em consulta para a maior parte do valor. Eles
            aparecem em bege até a consulta terminar.
          </p>
        )}
        {knownFailed && (
          <p
            role="note"
            className="rounded-xl bg-[#fff4e5] px-4 py-3 text-sm text-[#5c3a00]"
          >
            Não foi possível conferir quais municípios ainda estão com o porte
            em consulta. Os percentuais abaixo podem estar baixos onde essa
            consulta não terminou.
          </p>
        )}
      </div>
    </div>
  );
}
