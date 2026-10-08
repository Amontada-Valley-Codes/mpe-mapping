"use client";

import { usePremiumAnalytics } from "../hooks/usePremiumAnalytics";
import { periodLabel } from "../public-contracts";
import type { GestorAccess } from "@/features/billing/gestor-access";
import { PremiumFilters } from "./PremiumFilters";
import { PublicExport } from "./PublicExport";
import { PremiumIndicators } from "./PremiumIndicators";
import { PublicChart } from "./PublicCharts";
import { QueryPanel } from "./QueryPanel";
import { MonthlyAnalysisWithAnnual } from "./LiveSummary";
import { PremiumTerritory } from "./PremiumTerritory";
import {
  sections,
  sectionResources,
  resources,
  type AnalyticsSection,
} from "../premium-catalog";
import { PremiumResource } from "./PremiumResource";
import { useGestorFilters } from "./GestorFiltersContext";
import {
  comparisonSections,
  type ComparisonSection,
} from "../comparison-contracts";
import { MunicipalComparison } from "./MunicipalComparison";

export function PremiumAnalytics({
  access,
  territoryFocus = false,
  section: requestedSection,
}: {
  access: GestorAccess;
  territoryFocus?: boolean;
  section?: AnalyticsSection;
}) {
  const section =
    requestedSection ?? (territoryFocus ? "territory" : "overview");

  const { filters, setFilters, selection, setSelection } = useGestorFilters();

  const allowComparison = comparisonSections.includes(
    section as ComparisonSection,
  );

  const comparing = allowComparison && selection.mode === "comparison";

  const queries = usePremiumAnalytics(filters, section, !comparing);

  const municipalities = queries.municipalities.data?.data.elements ?? [];

  const names = new Map(
    municipalities.map((m) => [m.codigo_municipio, m.nome_municipio]),
  );

  const catalog = sectionResources(section);

  const comparison = {
    section: section as ComparisonSection,
    input: { municipalities: selection.municipalities, period: filters },
  };

  const scope = comparing
    ? selection.municipalities.map((code) => names.get(code) ?? code)
    : [
        filters.municipality
          ? (names.get(filters.municipality) ?? filters.municipality)
          : "Todos os municípios · visão consolidada",
      ];

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl font-medium tracking-tight">
          {sections[section].title}
        </h1>

        <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500">
          {sections[section].description}
        </p>
      </header>

      <PremiumFilters
        key={section + JSON.stringify(filters) + JSON.stringify(selection)}
        initialFilters={filters}
        initialMode={selection}
        allowComparison={allowComparison}
        municipalities={municipalities}
        loading={queries.municipalities.isPending}
        error={queries.municipalities.error?.message}
        onRetry={() => void queries.municipalities.refetch()}
        onApply={(next, mode) => {
          setFilters(next);
          setSelection(mode);
        }}
      />

      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center">
        <div aria-live="polite" className="space-y-1">
          <p className="text-xs font-medium text-slate-700">
            {comparing ? "Comparação entre municípios" : "Análise individual"}{" "}
            <span className="mx-1.5 text-slate-300">/</span>{" "}
            {periodLabel(filters)}
          </p>

          <p className="max-w-3xl text-xs leading-5 text-slate-500">
            {scope.join(" · ")}
          </p>
        </div>

        <PublicExport
          key={section + JSON.stringify(filters) + JSON.stringify(selection)}
          access={access}
          filters={filters}
          section={section}
          comparison={comparing ? comparison : undefined}
        />
      </div>

      {comparing ? (
        <MunicipalComparison
          key={section + JSON.stringify(comparison.input)}
          section={comparison.section}
          input={comparison.input}
          names={names}
        />
      ) : (
        <>
          {section === "overview" && (
            <>
              <PremiumIndicators
                expense={queries.expense}
                companies={queries.companies}
              />

              <section className="grid gap-4 xl:grid-cols-2">
                <PublicChart query={queries.values} kind="value" />

                <PublicChart query={queries.companies} kind="companies" />
              </section>

              <p className="text-xs text-slate-500">
                Os gráficos apresentam os valores e a quantidade de empresas por
                porte, mantendo as classificações retornadas pela API.
              </p>

              <PremiumResource id="general" filters={filters} />
            </>
          )}

          {section === "evolution" && (
            <>
              {filters.startYear === filters.endYear &&
                filters.startYear !== undefined && (
                  <p className="text-xs text-slate-500">
                    Para comparar anos, amplie o período. O recorte atual contém
                    um único ano.
                  </p>
                )}

              <section aria-label="Evolução mensal">
                <QueryPanel query={queries.monthly}>
                  {(rows) => (
                    <MonthlyAnalysisWithAnnual
                      rows={rows}
                      year={filters.startYear ?? 2025}
                      period={periodLabel(filters)}
                      filters={filters}
                    />
                  )}
                </QueryPanel>
              </section>
            </>
          )}

          {section === "territory" && (
            <section
              className="panel min-w-0 p-4 sm:p-5"
              aria-label="Análise territorial"
            >
              <h2 className="mb-4 text-lg font-medium">
                Distribuição dos recursos por município
              </h2>

              <QueryPanel query={queries.territory}>
                {(rows) => (
                  <PremiumTerritory
                    key={JSON.stringify(filters)}
                    rows={rows}
                    names={names}
                  />
                )}
              </QueryPanel>
            </section>
          )}

          {catalog.some((id) => id !== "general") && (
            <div className="space-y-4">
              {catalog
                .filter(
                  (id) =>
                    id !== "general" &&
                    !(section === "overview" && id === "size") &&
                    resources[id].kind === "analysis",
                )
                .map((id) => (
                  <PremiumResource key={id} id={id} filters={filters} />
                ))}

              <div className="grid items-start gap-4 xl:grid-cols-2">
                {catalog
                  .filter(
                    (id) =>
                      resources[id].kind === "chart" &&
                      !(section === "overview" && id === "companyShare"),
                  )
                  .map((id) => (
                    <PremiumResource key={id} id={id} filters={filters} />
                  ))}
              </div>
            </div>
          )}
        </>
      )}

      <p className="text-[11px] leading-5 text-slate-400">
        Fonte: Atlas. Ausências não equivalem a zero. As classificações e os
        períodos seguem os dados disponíveis.
      </p>
    </div>
  );
}
