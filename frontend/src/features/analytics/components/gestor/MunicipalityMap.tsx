"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { currency } from "@/shared/config/product";
import {
  SearchField,
  combina,
  semAcento,
} from "@/shared/components/ListControls";
import { int, money, pct } from "../../gestor-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import {
  MAP_PENDING,
  metricColors,
  mpeMapData,
  type MapMetric,
  type MpeCityValue,
  type MpeMapData,
} from "../../mpe-map";
import { MAP_EMPTY } from "../../origin-map";
import type { PublicFilters } from "../../public-contracts";
import {
  CeSvg,
  MapSkeleton,
  useCeGeometry,
  type CeGeometry,
} from "./CeMapBase";
import { Loadable } from "./ui";

/** A cidade fixada com um clique: o que o painel de detalhe precisa. */
export type PinnedCity = {
  ibge: string;
  /** Código do município no TCE-CE (o das análises). */
  code: string;
  label: string;
  /** Números do mapa; vazio quando a cidade não teve despesa no período. */
  data: MpeCityValue | undefined;
};

/**
 * Mapa do Ceará por município. A cor mostra a métrica escolhida; passar o
 * mouse dá uma prévia e clicar fixa a cidade e abre `renderDetail` ao lado
 * (ou embaixo, no celular).
 */
export function MunicipalityMap({
  period,
  metric,
  asTable = false,
  renderDetail,
}: {
  /** Só o período vale: o mapa sempre mostra o estado inteiro. */
  period: PublicFilters;
  metric: MapMetric;
  /** Mostra as cidades numa tabela no lugar do desenho do mapa. */
  asTable?: boolean;
  renderDetail: (city: PinnedCity, close: () => void) => ReactNode;
}) {
  const filters = { ...period, municipality: "" };
  const all = useGestorQuery("municipios", filters);
  const known = useGestorQuery("municipiosPorteConhecido", filters);
  const { geo, failed } = useCeGeometry();

  if (failed)
    return (
      <p role="alert" className="rounded-xl bg-canvas p-5 text-[15px]">
        Não foi possível carregar o mapa. As outras telas do Gestor continuam
        funcionando.
      </p>
    );

  return (
    <Loadable
      query={all}
      label="o mapa dos municípios"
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
            metric={metric}
            asTable={asTable}
            knownFailed={known.isError}
            renderDetail={renderDetail}
          />
        )
      }
    </Loadable>
  );
}

function MapBody({
  geo,
  data,
  metric,
  asTable,
  knownFailed,
  renderDetail,
}: {
  geo: CeGeometry;
  data: MpeMapData;
  metric: MapMetric;
  asTable: boolean;
  knownFailed: boolean;
  renderDetail: (city: PinnedCity, close: () => void) => ReactNode;
}) {
  // O mouse só pré-visualiza; o clique (ou toque) fixa a cidade e abre o
  // detalhe, para dar tempo de ler sem o painel sumir.
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const active = hover ?? pinned;
  const colors = useMemo(() => metricColors(data, metric), [data, metric]);
  const detailRef = useRef<HTMLDivElement>(null);

  // Abaixo de 1280 px o detalhe fica embaixo do mapa: leva a tela até ele.
  useEffect(() => {
    if (pinned && window.matchMedia("(max-width: 1279px)").matches)
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [pinned]);

  const cityOf = (ibge: string | null) =>
    ibge ? geo.CE_CITIES.find((c) => c.ibge === ibge) : undefined;
  const shown = cityOf(active);
  const shownValue = active ? data.byIbge.get(active) : undefined;
  const pinnedCity = cityOf(pinned);

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <div
        id="c-mapa"
        className="mx-auto w-full max-w-[560px] xl:sticky xl:top-4 xl:max-w-none"
      >
        {asTable ? (
          <CityTable
            geo={geo}
            data={data}
            metric={metric}
            pinned={pinned}
            onPick={setPinned}
          />
        ) : (
          <CeSvg
            geo={geo}
            label={`Mapa do Ceará: ${metric === "share" ? "parte do valor pago a micro e pequenas empresas" : "valor pago"} em cada um dos ${int(data.byIbge.size)} municípios com despesa no período. Os mesmos dados estão no painel de cada município.`}
            fillOf={(city) => colors.fill(city.ibge)}
            highlighted={new Set(pinned ? [pinned] : [])}
            active={active}
            onHover={setHover}
            onPick={setPinned}
          />
        )}
      </div>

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
              ) : metric === "value" ? (
                <p className="mt-1">
                  <strong title={currency(shownValue.value)}>
                    {money(shownValue.value)}
                  </strong>{" "}
                  pagos no período
                  {shownValue.reliable &&
                    ` · ${pct(shownValue.share)} para micro e pequenas empresas`}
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
              Passe o mouse sobre uma cidade para ver os números. Clique (ou
              toque) para abrir o resumo dela.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">
            {metric === "share"
              ? "Parte do valor pago a micro e pequenas empresas"
              : "Valor pago pela prefeitura no período"}
          </p>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {colors.legend.map((band) => {
              const fmt = metric === "share" ? pct : money;
              return (
                <li key={band.color} className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="inline-block size-4 rounded-sm border border-line"
                    style={{ background: band.color }}
                  />
                  <span className="tabular-nums">
                    {fmt(band.min) === fmt(band.max)
                      ? fmt(band.min)
                      : `${fmt(band.min)} a ${fmt(band.max)}`}
                  </span>
                </li>
              );
            })}
            {metric === "share" && data.pendingCount > 0 && (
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
            Cada cor reúne cerca de um quinto das cidades.
            {pinned && " O contorno escuro é a cidade aberta no resumo."} MEI
            conta como micro e pequena empresa; o porte é o do cadastro atual
            das empresas.
          </p>
        </div>

        {metric === "share" && data.pendingCount > 0 && (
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
            em consulta. Os percentuais podem estar baixos onde essa consulta
            não terminou.
          </p>
        )}

        <div ref={detailRef} className="scroll-mt-4">
          {pinnedCity &&
            renderDetail(
              {
                ibge: pinnedCity.ibge,
                code: pinnedCity.code,
                label: pinnedCity.label,
                data: data.byIbge.get(pinnedCity.ibge),
              },
              () => setPinned(null),
            )}
        </div>
      </div>
    </div>
  );
}

/** As mesmas cidades do mapa, em tabela; clicar no nome abre o resumo. */
function CityTable({
  geo,
  data,
  metric,
  pinned,
  onPick,
}: {
  geo: CeGeometry;
  data: MpeMapData;
  metric: MapMetric;
  pinned: string | null;
  onPick: (ibge: string) => void;
}) {
  const rows = geo.CE_CITIES.flatMap((c) => {
    const v = data.byIbge.get(c.ibge);
    return v ? [{ city: c, v }] : [];
  }).sort((a, b) =>
    metric === "value"
      ? b.v.value - a.v.value
      : // Porte em consulta vai para o fim: o percentual ainda não vale.
        Number(b.v.reliable) - Number(a.v.reliable) || b.v.share - a.v.share,
  );
  const semDespesa = geo.CE_CITIES.length - rows.length;
  const [q, setQ] = useState("");
  const termo = semAcento(q);
  const visiveis = termo ? rows.filter((r) => combina(r.city.label, q)) : rows;

  return (
    <div className="flex flex-col gap-2">
      <SearchField
        id="busca-cidade"
        label="Buscar cidade"
        value={q}
        onChange={setQ}
        placeholder="Nome da cidade"
      />
      {visiveis.length === 0 && (
        <p className="py-4 text-center text-[15px] text-muted-foreground">
          Nenhuma cidade com despesa no período tem esse nome.
        </p>
      )}
      <div
        hidden={visiveis.length === 0}
        className="max-h-[520px] overflow-y-auto rounded-xl border border-line"
      >
        <table className="w-full border-collapse text-left text-[15px] tabular-nums">
          <caption className="sr-only">
            Valor pago e parte das micro e pequenas empresas em cada município
          </caption>
          <thead className="sticky top-0 bg-white">
            <tr className="border-b border-line text-sm text-muted-foreground">
              <th scope="col" className="py-2.5 pr-3 pl-3 font-semibold">
                Cidade
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Valor pago
              </th>
              <th scope="col" className="py-2.5 pr-3 text-right font-semibold">
                Parte das MPEs
              </th>
            </tr>
          </thead>
          <tbody>
            {visiveis.map(({ city, v }) => (
              <tr
                key={city.ibge}
                className={`border-b border-line-soft last:border-0 ${pinned === city.ibge ? "bg-tint" : ""}`}
              >
                <th scope="row" className="py-1 pr-3 pl-1 font-semibold">
                  <button
                    type="button"
                    aria-pressed={pinned === city.ibge}
                    onClick={() => onPick(city.ibge)}
                    className="min-h-11 rounded-md px-2 text-left hover:underline"
                  >
                    {city.label}
                  </button>
                </th>
                <td
                  className="px-3 py-1 text-right whitespace-nowrap"
                  title={currency(v.value)}
                >
                  {money(v.value)}
                </td>
                <td className="py-1 pr-3 text-right whitespace-nowrap">
                  {v.reliable ? (
                    pct(v.share)
                  ) : (
                    <span className="text-muted-foreground">Em consulta</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground">
        {int(rows.length)} cidades com despesa no período
        {semDespesa > 0 && ` · ${int(semDespesa)} sem despesa ficam fora`}.
        Clique no nome para abrir o resumo.
      </p>
    </div>
  );
}
