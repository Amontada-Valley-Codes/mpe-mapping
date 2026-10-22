"use client";
import { currency } from "@/shared/config/product";
import type { PublicFilters } from "../../public-contracts";
import {
  groupOrigin,
  int,
  money,
  pct,
  sameName,
  topCities,
} from "../../gestor-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import { useState } from "react";
import { Lead, Loadable, Meter, NumberTable, Panel, TableToggle } from "./ui";

export function OriginSection({
  filters,
  scopeName,
}: {
  filters: PublicFilters;
  scopeName: string;
}) {
  const origin = useGestorQuery("origin", filters);
  const [asTable, setAsTable] = useState(false);
  const own = filters.municipality ? scopeName : undefined;
  const groups = origin.data ? groupOrigin(origin.data, own) : [];
  const cities = origin.data ? topCities(origin.data, 10) : null;
  const local = groups.find((g) => g.key === "local");
  const ceara = groups.find((g) => g.key === "ceara");
  const fora = groups.find((g) => g.key === "fora");
  const leader = cities?.rows[0];

  return (
    <>
      {origin.data && origin.data.length > 0 && (
        <Lead>
          {own && local ? (
            <>
              <strong className="text-[22px] font-extrabold text-ink">
                {pct(local.share)}
              </strong>{" "}
              do valor ficou com empresas de {own}.
            </>
          ) : (
            <>
              <strong className="text-[22px] font-extrabold text-ink">
                {pct(ceara?.share ?? 0)}
              </strong>{" "}
              do valor ficou com fornecedores do Ceará; {pct(fora?.share ?? 0)}{" "}
              foi para outros estados.
            </>
          )}
          {leader && !sameName(leader.municipio, own) && (
            <>
              {" "}
              Só {leader.name.replace(/ \(CE\)$/, "")} ficou com{" "}
              {pct(leader.share)}.
            </>
          )}
        </Lead>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel
          id="t-grupos"
          title={own ? "Quanto ficou na cidade?" : "Quanto ficou no Ceará?"}
          description="Valor empenhado agrupado pelo local do fornecedor"
        >
          <Loadable
            query={origin}
            label="a origem dos fornecedores"
            isEmpty={(rows) => rows.length === 0}
          >
            {() => (
              <ul className="flex flex-col gap-4">
                {groups.map((g) => (
                  <li key={g.key} className="flex flex-col gap-1.5">
                    <p className="flex flex-wrap justify-between gap-x-3 text-[15px]">
                      <span className="font-semibold">{g.label}</span>
                      <span className="tabular-nums">
                        <strong>{pct(g.share)}</strong>{" "}
                        <span
                          className="text-muted-foreground"
                          title={currency(g.value)}
                        >
                          · {money(g.value)}
                        </span>
                      </span>
                    </p>
                    <Meter value={g.share} color={g.color} height="h-4" />
                  </li>
                ))}
              </ul>
            )}
          </Loadable>
          {groups.some((g) => g.key === "ni") && (
            <p className="text-sm text-muted-foreground">
              “Local não informado” reúne itens em que a fonte não trouxe a
              cidade do fornecedor.
            </p>
          )}
        </Panel>

        <Panel
          id="t-cidades"
          title="Quais cidades mais fornecem?"
          description="% do valor total · a barra vai de 0% a 100%"
          action={
            <TableToggle
              table={asTable}
              onChange={setAsTable}
              controls="c-cidades"
            />
          }
        >
          <div id="c-cidades" className="flex flex-col gap-5">
            <Loadable
              query={origin}
              label="as cidades fornecedoras"
              isEmpty={(rows) => rows.length === 0}
            >
              {() => (
                <>
                  {asTable ? (
                    <NumberTable
                      caption="Cidades que mais fornecem"
                      head={["Cidade", "% do valor", "Valor", "Empresas"]}
                      hideOnPhone={[3]}
                      rows={(cities?.rows ?? []).map((c, i) => ({
                        key: c.name,
                        cells: [
                          `${i + 1}º ${c.name}`,
                          pct(c.share),
                          <span key="v" title={currency(c.value)}>
                            {money(c.value)}
                          </span>,
                          c.companies != null && c.companies > 0
                            ? int(c.companies)
                            : "—",
                        ],
                      }))}
                    />
                  ) : (
                    <ol className="flex flex-col gap-3.5">
                      {cities?.rows.map((c, i) => {
                        const mine =
                          sameName(c.municipio, own) && c.uf === "CE";
                        return (
                          <li
                            key={c.name}
                            className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-2"
                          >
                            <span className="text-[15px] font-bold text-muted-foreground tabular-nums">
                              {i + 1}º
                            </span>
                            <div className="flex min-w-0 flex-col gap-1.5">
                              <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px]">
                                <span className="font-semibold">
                                  {c.name}
                                  {mine && (
                                    <span className="ml-2 rounded-full bg-tint px-2.5 py-0.5 text-sm font-semibold text-[#0b4fb3]">
                                      seu município
                                    </span>
                                  )}
                                </span>
                                <span className="tabular-nums">
                                  <strong>{pct(c.share)}</strong>{" "}
                                  <span
                                    className="text-muted-foreground"
                                    title={currency(c.value)}
                                  >
                                    · {money(c.value)}
                                  </span>
                                </span>
                              </p>
                              <Meter
                                value={c.share}
                                color={mine ? "#001e2d" : "#1677ff"}
                              />
                              {c.companies != null && c.companies > 0 && (
                                <p className="text-sm text-muted-foreground">
                                  {int(c.companies)}{" "}
                                  {c.companies === 1 ? "empresa" : "empresas"}
                                </p>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                  {cities && cities.total > cities.rows.length && (
                    <p className="text-sm text-muted-foreground">
                      Mostrando as {cities.rows.length} maiores de{" "}
                      {int(cities.total)} cidades fornecedoras. A lista completa
                      está no CSV.
                    </p>
                  )}
                </>
              )}
            </Loadable>
          </div>
        </Panel>
      </div>
    </>
  );
}
