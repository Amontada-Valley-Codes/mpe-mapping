"use client";
import { currency } from "@/shared/config/product";
import type { PublicFilters } from "../../public-contracts";
import {
  groupOrigin,
  int,
  localShare,
  money,
  pct,
  rankInState,
  sameName,
  topCities,
} from "../../gestor-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import { useState } from "react";
import { Lead, Loadable, Meter, NumberTable, Panel, TableToggle } from "./ui";

/** "Fortaleza (CE)" → "Fortaleza". */
const cityOnly = (name: string) => name.replace(/ \(CE\)$/, "");

export function OriginSection({
  filters,
  scopeName,
  scopeReady = true,
}: {
  filters: PublicFilters;
  scopeName: string;
  /** false enquanto o nome do município ainda não chegou (só o código). */
  scopeReady?: boolean;
}) {
  const scoped = !!filters.municipality;
  // Sem o nome, nada de "empresas de 037": a tela espera a lista chegar.
  const own = scoped && scopeReady ? scopeName : undefined;
  const kinds = useGestorQuery("originKinds", filters);
  const origin = useGestorQuery("origin", filters);
  // Mesmo período, sem filtro de município: onde as empresas da cidade
  // escolhida ficam no ranking do estado inteiro (mesma chave da visão "Todos").
  const statePeriod: PublicFilters = { ...filters, municipality: "" };
  const stateOrigin = useGestorQuery("origin", statePeriod, scoped);
  const [asTable, setAsTable] = useState(false);

  const groups = kinds.data ? groupOrigin(kinds.data, own, scoped) : [];
  const share = (key: string) => groups.find((g) => g.key === key)?.share ?? 0;
  const hasNi = groups.some((g) => g.key === "ni");
  const cities = origin.data ? topCities(origin.data, 10) : null;
  const total = origin.data
    ? origin.data.reduce((s, r) => s + r.valor_total, 0)
    : 0;
  const leader = cities?.rows[0];
  const stateRank =
    own && stateOrigin.data ? rankInState(stateOrigin.data, own) : null;
  const ownLocal = kinds.data && !scoped ? localShare(kinds.data) : null;

  const leaderSentence =
    leader && !sameName(leader.municipio, own) ? (
      <>
        {" "}
        {cityOnly(leader.name)}, sozinha, ficou com {pct(leader.share)}.
      </>
    ) : null;

  return (
    <>
      {kinds.data && kinds.data.length > 0 && (!scoped || own) && (
        <Lead>
          {scoped ? (
            <>
              <strong className="text-[22px] font-extrabold text-ink">
                {pct(share("local"))}
              </strong>{" "}
              do que {own} pagou ficou com empresas da própria cidade.
            </>
          ) : (
            <>
              <strong className="text-[22px] font-extrabold text-ink">
                {pct(share("ceara"))}
              </strong>{" "}
              do valor ficou com fornecedores do Ceará e{" "}
              {pct(share("fora"))} foi para outros estados
              {hasNi && <>; {pct(share("ni"))} não tem o local informado</>}.
              {ownLocal != null && (
                <>
                  {" "}
                  Somando as prefeituras, {pct(ownLocal)} ficou com empresas
                  da própria cidade que comprou.
                </>
              )}
            </>
          )}
          {leaderSentence}
        </Lead>
      )}

      {scoped && own && (
        <p
          role="note"
          aria-live="polite"
          className="-mt-2 max-w-[760px] rounded-xl bg-tint px-4 py-3 text-[15px] text-ink"
        >
          {stateOrigin.isPending ? (
            "Calculando a posição no ranking do estado…"
          ) : stateOrigin.isError ? (
            "Não foi possível calcular a posição no ranking do estado."
          ) : stateRank ? (
            <>
              Somando as compras de todas as prefeituras, empresas de {own}{" "}
              ficam em <strong>{stateRank.position}º lugar</strong> entre{" "}
              {int(stateRank.of)} cidades fornecedoras, com{" "}
              <strong>{pct(stateRank.share)}</strong> do valor. A lista
              abaixo mostra só o que {own} comprou.
            </>
          ) : (
            <>
              No ranking do estado inteiro, empresas de {own} não aparecem
              entre as cidades fornecedoras deste período.
            </>
          )}
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel
          id="t-grupos"
          title={scoped ? "Quanto ficou na cidade?" : "Quanto ficou no Ceará?"}
          description={
            scoped
              ? `O que ${own ?? "o município"} pagou, agrupado pelo local do fornecedor`
              : "O que todas as prefeituras pagaram, agrupado pelo local do fornecedor"
          }
        >
          <Loadable
            query={kinds}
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
          {hasNi && (
            <p className="text-sm text-muted-foreground">
              “Local não informado” reúne itens em que a fonte não trouxe a
              cidade do fornecedor.
            </p>
          )}
        </Panel>

        <Panel
          id="t-cidades"
          title={
            scoped
              ? `De onde vêm os fornecedores de ${own ?? "o município"}?`
              : "Quais cidades mais vendem para as prefeituras?"
          }
          description={
            total > 0
              ? scoped
                ? `% do que ${own ?? "o município"} pagou (${money(total)}) · a barra vai de 0% a 100%`
                : `% do total pago pelas prefeituras (${money(total)}) · a barra vai de 0% a 100%`
              : "% do valor total · a barra vai de 0% a 100%"
          }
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
                      caption={
                        scoped
                          ? `De onde vêm os fornecedores de ${own ?? "o município"}`
                          : "Cidades que mais vendem para as prefeituras"
                      }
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
                          !!own && sameName(c.municipio, own) && c.uf === "CE";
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
