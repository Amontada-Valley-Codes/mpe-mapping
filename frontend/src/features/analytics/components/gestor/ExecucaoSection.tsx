"use client";
import { useState } from "react";
import {
  Pagination,
  combina,
  SearchField,
  semAcento,
  usePaged,
} from "@/shared/components/ListControls";
import type { PublicFilters } from "../../public-contracts";
import {
  KPIS_EXECUCAO,
  metaOrgaos,
  type OrgaoRecord,
} from "../../execucao-contracts";
import { useMunicipalities } from "./GestorFilterBar";
import { inPeriod, int, money, pct, titleCase } from "../../gestor-contracts";
import {
  ConcentracaoPanel,
  ExecucaoPorPortePanel,
  FaixasValorPanel,
  PerfilMpePanel,
  SetorPanel,
} from "./MaisPaineis";

/** "25" ou "27,5": a meta sem casas desnecessárias. */
const dec = (v: number) =>
  v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
import { useGestorQuery } from "../../hooks/useGestorData";
import { sizeMeta } from "../../sizes";
import { KpiCards } from "./KpiCards";
import { Loadable, Meter, Panel, Swatch } from "./ui";

const COR_MPE = "#1677ff";

const nome = (v: string | null) => (v ? titleCase(v) : "Não informado");

/** Órgãos (secretarias), maiores fornecedores e prazo de pagamento. */
export function ExecucaoSection({ filters }: { filters: PublicFilters }) {
  const orgaos = useGestorQuery("orgaos", filters);
  const fornecedores = useGestorQuery("fornecedores", filters);
  const prazo = useGestorQuery("prazo", filters);
  // A meta vem do KPI-17 (o serviço de dados lê KPI_META_SHARE_MPE).
  const kpis = useGestorQuery("kpis", filters);
  const META = metaOrgaos(kpis.data ?? undefined);
  // Com todos os municípios, cada linha diz de que cidade é o órgão.
  const allCities = !filters.municipality;
  const municipalities = useMunicipalities();
  const cityName = new Map(
    (municipalities.data?.data.elements ?? []).map((m) => [
      m.codigo_municipio,
      m.nome_municipio,
    ]),
  );
  const cityOf = (code: string | null) =>
    code ? (cityName.get(code) ?? code) : "Município não informado";

  return (
    <>
      <KpiCards
        filters={filters}
        chaves={KPIS_EXECUCAO}
        label="Indicadores de órgãos e fornecedores"
      />

      <Panel
        id="t-orgaos"
        title={
          allCities
            ? "Quanto cada órgão das prefeituras paga às MPEs"
            : "Quanto cada órgão paga às MPEs"
        }
        description={`Valor pago ${inPeriod(filters)} e a parte que foi para ME e EPP. A linha marca a meta de ${dec(META)}%.`}
      >
        <Loadable
          query={orgaos}
          label="os órgãos"
          isEmpty={(d) => d.length === 0}
          height="h-72"
        >
          {(rows) => (
            <OrgaosTable
              rows={rows}
              allCities={allCities}
              cityOf={cityOf}
              meta={META}
            />
          )}
        </Loadable>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel
          id="t-fornecedores"
          title="Os 10 fornecedores que mais receberam"
          description="Com o porte de cada um e quanto do total os maiores somam"
        >
          <Loadable
            query={fornecedores}
            label="os fornecedores"
            isEmpty={(d) => d.length === 0}
            height="h-72"
          >
            {(rows) => (
              <ol className="flex flex-col divide-y divide-line-soft">
                {rows.map((r, i) => {
                  const porte = sizeMeta(r.porte ?? "NÃO INFORMADO");
                  return (
                    <li
                      key={(r.cnpj ?? "") + i}
                      className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <span className="w-6 shrink-0 text-right font-bold text-muted-foreground tabular-nums">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold break-words">
                          {nome(r.razao_social)}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                          <Swatch color={porte.color} />
                          {porte.short}
                          {r.percentual_acumulado != null &&
                            ` · os ${i + 1} maiores somam ${pct(r.percentual_acumulado)}`}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {money(r.valor_pago)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </Loadable>
        </Panel>

        <Panel
          id="t-prazo"
          title="Quanto tempo leva para pagar"
          description="Dias entre o empenho e o pagamento. Metade dos pagamentos sai em até a mediana."
        >
          <Loadable
            query={prazo}
            label="o prazo de pagamento"
            isEmpty={(d) => d.length === 0}
            height="h-56"
          >
            {(rows) => {
              const max = Math.max(
                1,
                ...rows.map((r) => r.p75_dias ?? r.mediana_dias ?? 0),
              );
              return (
                <ul className="flex flex-col gap-4">
                  {rows.map((r) => {
                    const porte = sizeMeta(r.grupo);
                    return (
                      <li key={r.grupo} className="flex flex-col gap-1.5">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <Swatch color={porte.color} />
                            {porte.short}
                          </span>
                          <span className="font-bold tabular-nums">
                            {r.mediana_dias == null
                              ? "—"
                              : `${int(r.mediana_dias)} dias`}
                          </span>
                        </div>
                        <Meter
                          value={((r.mediana_dias ?? 0) / max) * 100}
                          color={porte.color}
                          label={`${porte.short}: mediana de ${r.mediana_dias ?? "sem"} dias`}
                        />
                        {r.p25_dias != null && r.p75_dias != null && (
                          <p className="text-sm text-muted-foreground">
                            A maioria sai entre {int(r.p25_dias)} e{" "}
                            {int(r.p75_dias)} dias
                            {r.qtd != null && ` · ${int(r.qtd)} pagamentos`}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              );
            }}
          </Loadable>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <ExecucaoPorPortePanel filters={filters} />
        <FaixasValorPanel filters={filters} />
      </div>
      <ConcentracaoPanel filters={filters} />
      <div className="grid gap-6 xl:grid-cols-2">
        <SetorPanel filters={filters} />
        <PerfilMpePanel filters={filters} />
      </div>
    </>
  );
}

/** Todos os órgãos, do que mais pagou ao que menos, com busca e páginas. */
function OrgaosTable({
  rows,
  allCities,
  cityOf,
  meta,
}: {
  rows: OrgaoRecord[];
  allCities: boolean;
  cityOf: (code: string | null) => string;
  meta: number;
}) {
  const [q, setQ] = useState("");
  const termo = semAcento(q);
  const lista = [...rows]
    .sort((a, b) => b.valor_pago - a.valor_pago)
    .filter(
      (r) =>
        !termo ||
        combina(
          `${nome(r.orgao)} ${allCities ? cityOf(r.codigo_municipio) : ""}`,
          q,
        ),
    );
  const paged = usePaged(lista, 20, q);

  return (
    <div className="flex flex-col gap-4">
      <SearchField
        id="busca-orgao"
        label="Buscar órgão"
        value={q}
        onChange={setQ}
        placeholder={allCities ? "Nome do órgão ou da cidade" : "Nome do órgão"}
      />
      {lista.length === 0 ? (
        <p className="py-6 text-center text-base text-muted-foreground">
          Nenhum órgão com essa busca.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-[15px]">
            <caption className="sr-only">
              Valor pago e participação das MPEs por órgão
            </caption>
            <thead>
              <tr className="border-b border-line text-sm text-muted-foreground">
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Órgão
                </th>
                <th scope="col" className="py-3 pr-4 text-right font-semibold">
                  Valor pago
                </th>
                <th scope="col" className="w-[38%] py-3 font-semibold">
                  Parte das MPEs
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.items.map((r) => (
                <tr
                  key={`${r.codigo_municipio ?? ""}:${r.codigo_orgao}`}
                  className="border-b border-line-soft last:border-0"
                >
                  <th scope="row" className="py-3.5 pr-4 font-semibold">
                    {nome(r.orgao)}
                    {allCities && (
                      <span className="block text-sm font-normal text-muted-foreground">
                        {cityOf(r.codigo_municipio)}
                      </span>
                    )}
                  </th>
                  <td className="py-3.5 pr-4 text-right tabular-nums">
                    {money(r.valor_pago)}
                  </td>
                  <td className="py-3.5">
                    {r.share_mpe == null ? (
                      <span className="text-muted-foreground">Sem dado</span>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="relative flex-1">
                          <Meter value={r.share_mpe} color={COR_MPE} />
                          <span
                            aria-hidden
                            className="absolute -top-1 -bottom-1 w-0.5 bg-ink"
                            style={{ left: `${meta}%` }}
                          />
                        </div>
                        <span className="w-14 text-right font-semibold tabular-nums">
                          {pct(r.share_mpe)}
                        </span>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination paged={paged} label="órgãos" />
    </div>
  );
}
