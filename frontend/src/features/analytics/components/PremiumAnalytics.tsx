"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { GestorAccess } from "@/features/billing/gestor-access";
import { GestorExport } from "./gestor/GestorExport";
import {
  exportGestorSection,
  type GestorExportSection,
} from "../api/export-gestor";
import { periodLabel } from "../public-contracts";
import { sections, type AnalyticsSection } from "../premium-catalog";
import { OverviewSection } from "./gestor/OverviewSection";
import { EvolutionSection } from "./gestor/EvolutionSection";
import { OriginSection } from "./gestor/OriginSection";
import { NatureSection } from "./gestor/NatureSection";
import { QualitySection } from "./gestor/QualitySection";
import { ExecucaoSection } from "./gestor/ExecucaoSection";
import { GestorFilterBar, useMunicipalities } from "./gestor/GestorFilterBar";
import { NoDataYet } from "./DataCoverageNote";
import { useGestorFilters } from "./GestorFiltersContext";
import { useAvailableYears, useGestorQuery } from "../hooks/useGestorData";
import { inPeriod } from "../gestor-contracts";

/** Telas de análise do Gestor Público (modelo v2). */
export function PremiumAnalytics({
  access,
  section: requestedSection,
}: {
  access: GestorAccess;
  /** Mantido por compatibilidade; a distribuição territorial saiu do Gestor. */
  territoryFocus?: boolean;
  section?: AnalyticsSection;
}) {
  const section: AnalyticsSection =
    requestedSection && requestedSection !== "territory"
      ? requestedSection
      : "overview";
  const router = useRouter();
  const { filters, setFilters, setSelection } = useGestorFilters();
  const municipalities = useMunicipalities();
  const names = new Map(
    (municipalities.data?.data.elements ?? []).map((m) => [
      m.codigo_municipio,
      m.nome_municipio,
    ]),
  );
  const scopeName = filters.municipality
    ? (names.get(filters.municipality) ?? filters.municipality)
    : "Todos os municípios";
  const title = section === "overview" ? scopeName : sections[section].title;

  // A API de dados responde com erro nos gráficos quando o período não tem
  // registros. Conferimos antes pelo total anual e mostramos um aviso único.
  const annual = useGestorQuery("annual", filters);
  const available = useAvailableYears(filters.municipality);
  const empty =
    section !== "diagnostics" &&
    annual.isSuccess &&
    annual.data.reduce((sum, r) => sum + (r.valor_total ?? 0), 0) === 0;
  const munList = municipalities.data?.data.elements ?? [];
  const notYet =
    !!filters.municipality &&
    munList.find((m) => m.codigo_municipio === filters.municipality)
      ?.com_dados === false;
  const span = (available.data ?? [])
    .filter((r) => (r.valor_total ?? 0) > 0)
    .map((r) => r.ano);

  // Evolução com um ano só não mostra evolução: ao abrir a página, amplia
  // para todos os anos com dados. Uma vez só, para respeitar a escolha depois.
  const widened = useRef(false);
  useEffect(() => {
    if (section !== "evolution" || widened.current || span.length < 2) return;
    widened.current = true;
    if (filters.startYear === filters.endYear)
      setFilters({
        ...filters,
        startYear: span[0],
        endYear: span[span.length - 1],
      });
  }, [section, span, filters, setFilters]);

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
            {title}
          </h1>
          {/* No PDF os filtros não aparecem; esta linha diz o recorte. */}
          <p className="mt-1 hidden text-[15px] print:block">
            Município: <strong>{scopeName}</strong> · Período:{" "}
            <strong>{periodLabel(filters)}</strong>
          </p>
        </div>
        {section !== "execution" && (
          <GestorExport
            key={section + JSON.stringify(filters)}
            access={access}
            build={() =>
              exportGestorSection(section as GestorExportSection, filters)
            }
          />
        )}
      </header>

      <GestorFilterBar filters={filters} onChange={setFilters} />

      {empty && notYet ? (
        <NoDataYet name={scopeName} municipalities={munList} />
      ) : (
        empty && (
          <div
            role="status"
            className="rounded-2xl border border-line bg-white p-6 md:p-8"
          >
            <h2 className="text-xl font-bold">
              Sem compras registradas neste período
            </h2>
            <p className="mt-1 text-[15px] text-muted-foreground">
              Não há compras de {scopeName} {inPeriod(filters)}. Os blocos que
              dependem delas aparecem vazios; o que tiver dados continua
              aparecendo abaixo.
              {span.length > 0
                ? ` Os dados disponíveis vão de ${span[0]} a ${span[span.length - 1]}.`
                : " Tente outro município."}
            </p>
            {span.length > 0 && (
              <button
                type="button"
                className="ds-btn ds-btn-outline mt-4"
                onClick={() =>
                  setFilters({
                    ...filters,
                    startYear: span[0],
                    endYear: span[span.length - 1],
                  })
                }
              >
                Ver{" "}
                {span[0] === span[span.length - 1]
                  ? span[0]
                  : `${span[0]} a ${span[span.length - 1]}`}
              </button>
            )}
          </div>
        )
      )}

      {section === "overview" && (
        <OverviewSection
          filters={filters}
          scopeName={scopeName}
          onCompare={() => {
            setSelection({
              mode: "comparison",
              municipalities: filters.municipality
                ? [filters.municipality]
                : [],
            });
            router.push("/gestor/comparar");
          }}
        />
      )}
      {section === "evolution" && <EvolutionSection filters={filters} />}
      {section === "origin" && (
        <OriginSection filters={filters} scopeName={scopeName} />
      )}
      {section === "nature" && <NatureSection filters={filters} />}
      {section === "execution" && <ExecucaoSection filters={filters} />}
      {section === "diagnostics" && (
        <QualitySection filters={filters} scopeName={scopeName} />
      )}

      <p className="text-sm text-muted-foreground">
        Fonte: despesas pagas municipais (TCE-CE), organizadas pelo Atlas.
        Dado ausente na fonte não é tratado como zero.
        {section !== "diagnostics" && (
          <>
            {" "}
            <Link
              href="/gestor/diagnostico"
              className="underline underline-offset-2"
            >
              Ver qualidade dos dados
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
