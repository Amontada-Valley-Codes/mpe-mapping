"use client";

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
  // Enquanto a lista não chega, nada de mostrar o código do TCE no lugar do nome.
  const scopeReady = !filters.municipality || names.has(filters.municipality);
  const scopeName = filters.municipality
    ? (names.get(filters.municipality) ?? "Município selecionado")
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

  // A Evolução com um ano só oferece ampliar o período (botão na própria
  // seção); o filtro nunca muda sozinho, porque vale para todas as telas.

  return (
    <div className="flex flex-1 flex-col gap-6">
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
        <GestorExport
          key={section + JSON.stringify(filters)}
          access={access}
          build={() =>
            exportGestorSection(section as GestorExportSection, filters)
          }
        />
      </header>

      <GestorFilterBar filters={filters} onChange={setFilters} />

      {/* Sem a lista de municípios, o serviço de dados caiu: o aviso fica só na
          barra de filtros, sem um erro por bloco aqui embaixo. */}
      {!municipalities.isError && (
      <>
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
                ? ` Dados disponíveis: ${span[0] === span[span.length - 1] ? span[0] : `de ${span[0]} a ${span[span.length - 1]}`}.`
                : " Tente outro município."}
            </p>
            {/* Azul: é a saída da tela vazia. O tom escuro mantém o texto branco legível (7,5:1). */}
            {span.length > 0 && (
              <button
                type="button"
                className="ds-btn mt-4 bg-info text-white hover:bg-[#0a4396]"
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
          scopeReady={scopeReady}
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
        <OriginSection
          filters={filters}
          scopeName={scopeName}
          scopeReady={scopeReady}
        />
      )}
      {section === "nature" && <NatureSection filters={filters} />}
      {section === "execution" && <ExecucaoSection filters={filters} />}
      {section === "diagnostics" && (
        <QualitySection filters={filters} scopeName={scopeName} />
      )}
      </>
      )}

      {/* mt-auto: com pouco conteúdo, a fonte fica no pé da tela, não no meio. */}
      <p className="mt-auto text-sm text-muted-foreground">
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
