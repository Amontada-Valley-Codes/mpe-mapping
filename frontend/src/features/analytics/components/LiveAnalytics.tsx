"use client";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useLiveAnalytics } from "../hooks/useLiveAnalytics";
import {
  EmptyAnalysis,
  MonthlyAnalysis,
  ParticipationAnalysis,
} from "./LiveSummary";

import { QueryPanel } from "./QueryPanel";
import { PageHeader } from "@/shared/layouts/PageHeader";

import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import { Button } from "@/shared/ui/button";
import { currency } from "@/shared/config/product";
const number = (value: number) => value.toLocaleString("pt-BR");
export function LiveAnalytics({
  mode = "overview",
  publicView = false,
}: {
  mode?: "overview" | "contracts" | "territory";
  publicView?: boolean;
}) {
  if (mode === "contracts")
    return (
      <UnavailableFeature
        title="Por trás de cada contratação."
        description="As análises agregadas já estão disponíveis. A consulta individual de processos será ativada quando os registros forem disponibilizados."
      />
    );
  return (
    <LiveWorkspace
      territoryOnly={mode === "territory"}
      publicView={publicView}
    />
  );
}
function LiveWorkspace({
  territoryOnly,
  publicView,
}: {
  territoryOnly: boolean;
  publicView: boolean;
}) {
  const [filters, setFilters] = useState({
    year: new Date().getFullYear() - 1,
    municipality: "",
  });
  const [yearInput, setYearInput] = useState(String(filters.year));
  const [limit, setLimit] = useState(10);
  const queries = useLiveAnalytics(filters, territoryOnly);
  const names = new Map(
    queries.municipalities.data?.data.elements.map((m) => [
      m.codigo_municipio,
      m.nome_municipio,
    ]),
  );
  function selectMunicipality(municipality: string) {
    setFilters((current) => ({ ...current, municipality }));
    setLimit(10);
  }
  return (
    <>
      <PageHeader
        title={
          publicView
            ? "Uma leitura do mercado público."
            : territoryOnly
              ? "Onde os dados se encontram."
              : "Uma perspectiva mais ampla."
        }
        description="Dados da fonte Atlas. Explore a participação empresarial e a distribuição territorial das contratações disponíveis."
      />
      <form
        className="analytics-filters"
        onSubmit={(event) => {
          event.preventDefault();
          const year = Number(yearInput);
          if (Number.isInteger(year) && year >= 1990 && year <= 2100) {
            setFilters((current) => ({ ...current, year }));
            setLimit(10);
          }
        }}
      >
        <span className="editorial-label">RECORTE DE ANÁLISE</span>
        <label className="field">
          Ano
          <input
            type="number"
            name="year"
            min={1990}
            max={2100}
            required
            value={yearInput}
            onChange={(e) => setYearInput(e.target.value)}
            className="max-w-28"
          />
        </label>
        <label className="field flex-1">
          Município
          <select
            value={filters.municipality}
            onChange={(e) => selectMunicipality(e.target.value)}
            disabled={!queries.municipalities.data}
          >
            <option value="">Todos os municípios da base</option>
            {queries.municipalities.data?.data.elements.map((m) => (
              <option key={m.codigo_municipio} value={m.codigo_municipio}>
                {m.nome_municipio}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" className="self-end">
          Aplicar ano
        </Button>
      </form>
      {queries.municipalities.isError && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center gap-3 text-sm text-amber-800"
        >
          A lista de municípios não carregou. As análises gerais continuam
          disponíveis.
          <Button
            variant="outline"
            onClick={() => void queries.municipalities.refetch()}
          >
            Recarregar municípios
          </Button>
        </div>
      )}
      <p className="mb-8 text-xs leading-6 text-slate-500">
        Recorte ativo: {filters.year} ·{" "}
        {filters.municipality
          ? (names.get(filters.municipality) ?? filters.municipality)
          : "Todos os municípios disponíveis"}
        . A cobertura corresponde à base consultada.
      </p>
      {!territoryOnly && (
        <QueryPanel query={queries.monthly}>
          {(response) => (
            <MonthlyAnalysis rows={response.data} year={filters.year} />
          )}
        </QueryPanel>
      )}
      <div className={territoryOnly ? "" : "analytics-lower"}>
        {!territoryOnly && (
          <QueryPanel query={queries.participation}>
            {(response) => <ParticipationAnalysis rows={response.data} />}
          </QueryPanel>
        )}
        <section className={territoryOnly ? "" : "territory-ranking"}>
          <p className="editorial-label">03 / LEITURA TERRITORIAL</p>
          <h2 className="my-4 text-xl font-medium">
            Onde se concentram as contratações?
          </h2>
          <QueryPanel query={queries.territory}>
            {(response) => {
              const rows = [...response.data].sort(
                (a, b) => b.valor_total - a.valor_total,
              );
              if (!rows.length) return <EmptyAnalysis />;
              return (
                <>
                  <div>
                    {rows.slice(0, limit).map((row, index) => (
                      <button
                        key={row.codigo_municipio}
                        className="territory-row"
                        onClick={() => selectMunicipality(row.codigo_municipio)}
                        aria-label={
                          "Filtrar " +
                          (names.get(row.codigo_municipio) ??
                            row.codigo_municipio)
                        }
                      >
                        <span className="font-mono text-xs text-slate-400">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong>
                            {names.get(row.codigo_municipio) ??
                              "Município " + row.codigo_municipio}
                          </strong>
                          <span className="mt-2 block h-1 bg-slate-100">
                            <span
                              className="block h-full bg-blue-400"
                              style={{
                                width:
                                  rows[0].valor_total > 0
                                    ? (row.valor_total / rows[0].valor_total) *
                                        100 +
                                      "%"
                                    : "0%",
                              }}
                            />
                          </span>
                        </span>
                        <span className="text-right text-xs">
                          {currency(row.valor_total)}
                          <small className="mt-1 block text-slate-400">
                            {number(row.quantidade_licitacoes)} licitações
                          </small>
                        </span>
                        <ArrowUpRight size={14} />
                      </button>
                    ))}
                  </div>
                  {rows.length > limit && (
                    <Button
                      className="mt-5"
                      variant="outline"
                      onClick={() => setLimit((value) => value + 20)}
                    >
                      Ver mais municípios ({rows.length - limit})
                    </Button>
                  )}
                  <p className="mt-5 text-xs leading-6 text-slate-500">
                    Selecione uma localidade para aprofundar o recorte. As
                    quantidades são informadas por município e não representam
                    uma contagem nacional de processos únicos.
                  </p>
                </>
              );
            }}
          </QueryPanel>
        </section>
      </div>
    </>
  );
}
