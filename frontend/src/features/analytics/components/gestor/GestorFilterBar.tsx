"use client";
import { useQuery } from "@tanstack/react-query";
import { getMunicipalities, type ApiResult } from "../../api/live";
import type { PublicFilters } from "../../public-contracts";
import { useAvailableYears } from "../../hooks/useGestorData";
import { MunicipalitySelect } from "../MunicipalitySelect";
import { DataCoverageNote } from "../DataCoverageNote";
import { DataUpdateBadge } from "../DataUpdateBadge";
import { YearSelect } from "./YearSelect";
import { titleCase } from "../../gestor-contracts";

/** Só reescreve nomes todos em maiúsculas; nomes já bem escritos ficam como estão. */
const niceName = (name: string) =>
  name === name.toUpperCase() ? titleCase(name) : name;

async function unwrap<T>(result: Promise<ApiResult<T>>) {
  const value = await result;
  if (!value.ok) throw new Error(value.message);
  return value.data;
}

/** Lista de municípios (a mesma chave usada no resto do Atlas). */
export function useMunicipalities() {
  return useQuery({
    queryKey: ["atlas-live", "municipalities"],
    queryFn: () => unwrap(getMunicipalities()),
    // A API pode mandar o nome em maiúsculas; na tela fica "Aquiraz".
    select: (d) => ({
      ...d,
      data: {
        ...d.data,
        elements: d.data.elements.map((m) => ({
          ...m,
          nome_municipio: niceName(m.nome_municipio),
        })),
      },
    }),
    staleTime: 3_600_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/**
 * Filtros do Gestor no modelo v2: município e período numa barra só.
 * Cada mudança vale na hora, sem botão de aplicar.
 */
export function GestorFilterBar({
  filters,
  onChange,
  showMunicipality = true,
  children,
}: {
  filters: PublicFilters;
  onChange: (next: PublicFilters) => void;
  showMunicipality?: boolean;
  children?: React.ReactNode;
}) {
  const municipalities = useMunicipalities();
  const available = useAvailableYears(
    showMunicipality ? filters.municipality : "",
  );
  const years = [
    ...new Set([
      ...(available.data ?? [])
        .filter((r) => (r.valor_total ?? 0) > 0)
        .map((r) => r.ano),
      ...(filters.startYear !== undefined ? [filters.startYear] : []),
      ...(filters.endYear !== undefined ? [filters.endYear] : []),
    ]),
  ].sort();
  const start = filters.startYear ?? years[0];
  const end = filters.endYear ?? years[years.length - 1];
  const list = municipalities.data?.data.elements ?? [];

  return (
    <section
      aria-label="Filtros"
      className="no-print flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 md:p-5"
    >
      <div
        className={`grid grid-cols-2 items-end gap-3 ${showMunicipality ? "md:grid-cols-[minmax(0,2fr)_minmax(120px,1fr)_minmax(120px,1fr)]" : "sm:max-w-md"}`}
      >
        {showMunicipality && (
          <div className="col-span-2 md:col-span-1">
            <MunicipalitySelect
              municipalities={list}
              value={filters.municipality}
              disabled={municipalities.isPending}
              searchDisabled={municipalities.isPending}
              label="Município"
              placeholder="Todos os municípios"
              onChange={(municipality) =>
                onChange({ ...filters, municipality })
              }
            />
          </div>
        )}
        <YearSelect
          label="De"
          value={start}
          years={years}
          onChange={(s) =>
            onChange({
              ...filters,
              startYear: s,
              endYear: Math.max(s, end ?? s),
            })
          }
        />
        <YearSelect
          label="Até"
          value={end}
          years={years}
          onChange={(v) =>
            onChange({
              ...filters,
              startYear: Math.min(start ?? v, v),
              endYear: v,
            })
          }
        />
      </div>
      <DataUpdateBadge />
      {showMunicipality && <DataCoverageNote municipalities={list} dismissible />}
      {municipalities.isError && (
        <p role="alert" className="text-[15px] text-[#b42318]">
          Não foi possível carregar a lista de municípios.{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => void municipalities.refetch()}
          >
            Tentar novamente
          </button>
        </p>
      )}
      {children}
    </section>
  );
}
