"use client";
import { useMemo, useState } from "react";
import { currency } from "@/shared/config/product";
import {
  int,
  money,
  pct,
  sameName,
  type OriginRecord,
} from "../../gestor-contracts";
import { MAP_EMPTY, mapScale, originMapData } from "../../origin-map";
import { CeSvg, MapSkeleton, useCeGeometry } from "./CeMapBase";

/**
 * Mapa do Ceará colorido pelo valor pago a empresas sediadas em cada
 * município (origem dos fornecedores).
 */
export function OriginMap({
  rows,
  own,
}: {
  rows: OriginRecord[];
  /** Município escolhido no filtro: ganha contorno escuro. */
  own?: string;
}) {
  const { geo, failed } = useCeGeometry();
  const [active, setActive] = useState<string | null>(null);

  const data = useMemo(
    () => (geo ? originMapData(rows, geo.CE_CITIES) : null),
    [rows, geo],
  );
  const scale = useMemo(
    () => mapScale(data ? [...data.byIbge.values()].map((c) => c.value) : []),
    [data],
  );

  if (failed)
    return (
      <p role="alert" className="rounded-xl bg-canvas p-5 text-[15px]">
        Não foi possível carregar o mapa. A lista ao lado traz os mesmos dados.
      </p>
    );
  if (!geo || !data) return <MapSkeleton />;

  const ownIbge = own
    ? geo.CE_CITIES.find((c) => sameName(c.name, own))?.ibge
    : undefined;
  // Sem nada sob o mouse, o quadro mostra o município escolhido no filtro.
  const current = active ?? ownIbge ?? null;
  const shown = current ? geo.CE_CITIES.find((c) => c.ibge === current) : null;
  const shownValue = current ? data.byIbge.get(current) : undefined;
  const withValue = data.byIbge.size;
  const notOnMap =
    data.total > 0 ? ((data.outside + data.unmatched) / data.total) * 100 : 0;

  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <CeSvg
        geo={geo}
        label={`Mapa do Ceará: ${int(withValue)} municípios receberam pagamentos de empresas sediadas neles. Os mesmos dados estão na lista de cidades.`}
        fillOf={(city) => scale.colorOf(data.byIbge.get(city.ibge)?.value)}
        highlighted={new Set(ownIbge ? [ownIbge] : [])}
        active={active}
        onHover={setActive}
        onPick={setActive}
      />

      <div className="flex min-w-0 flex-col gap-5">
        <div
          aria-live="polite"
          className="min-h-[88px] rounded-xl bg-tint px-4 py-3 text-[15px] text-ink"
        >
          {shown ? (
            <>
              <p className="text-base font-bold">{shown.label}</p>
              {shownValue ? (
                <p className="mt-1">
                  Empresas daqui receberam{" "}
                  <strong>{pct(shownValue.share)}</strong> do valor pago ·{" "}
                  <span title={currency(shownValue.value)}>
                    {money(shownValue.value)}
                  </span>
                  {shownValue.companies != null && shownValue.companies > 0 && (
                    <>
                      {" "}
                      · {int(shownValue.companies)}{" "}
                      {shownValue.companies === 1 ? "empresa" : "empresas"}
                    </>
                  )}
                </p>
              ) : (
                <p className="mt-1 text-muted-foreground">
                  Nenhum pagamento a empresas sediadas aqui neste recorte.
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">
              Passe o mouse (ou toque) sobre uma cidade para ver quanto foi pago
              a empresas dela.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">
            Valor pago a empresas da cidade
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
                  {band.min === band.max
                    ? money(band.min)
                    : `${money(band.min)} a ${money(band.max)}`}
                </span>
              </li>
            ))}
            <li className="flex items-center gap-2">
              <span
                aria-hidden
                className="inline-block size-4 rounded-sm border border-line"
                style={{ background: MAP_EMPTY }}
              />
              <span>Sem pagamentos</span>
            </li>
          </ul>
          <p className="text-sm text-muted-foreground">
            Cada cor reúne cerca de um quinto das cidades com pagamento, porque
            poucas cidades concentram a maior parte do valor.
            {ownIbge && " O contorno escuro é o município escolhido."}
          </p>
        </div>

        {notOnMap >= 0.05 && (
          <p className="text-sm text-muted-foreground">
            {pct(notOnMap)} do valor foi para empresas de outros estados ou sem
            cidade informada e não aparece no mapa.
          </p>
        )}
      </div>
    </div>
  );
}
