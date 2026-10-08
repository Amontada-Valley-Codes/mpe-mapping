"use client";
import { useState } from "react";
import Link from "next/link";
import { LockKeyhole, ArrowUpRight } from "lucide-react";
import type { GestorAccess } from "@/features/billing/gestor-access";
import { PremiumPrompt } from "@/features/billing/components/PremiumPrompt";
import { usePublicAnalytics } from "../hooks/usePublicAnalytics";
import { periodLabel, type PublicFilters } from "../public-contracts";
import { PublicFiltersForm } from "./PublicFilters";
import { PublicExport } from "./PublicExport";
import { PublicIndicators } from "./PublicIndicators";
import { PublicChart } from "./PublicCharts";
export function PublicAnalytics({ access }: { access: GestorAccess }) {
  const [filters, setFilters] = useState<PublicFilters>({
    municipality: "",
    startYear: 2025,
    endYear: 2025,
  });
  const [feature, setFeature] = useState("");
  const queries = usePublicAnalytics(filters);
  const municipalities = queries.municipalities.data?.data.elements ?? [];
  const name = filters.municipality
    ? (municipalities.find((m) => m.codigo_municipio === filters.municipality)
        ?.nome_municipio ?? filters.municipality)
    : "Todos os municípios";
  return (
    <div className="space-y-5">
      <h1 className="sr-only">Poder Público</h1>
      <PublicFiltersForm
        municipalities={municipalities}
        loading={queries.municipalities.isPending}
        error={queries.municipalities.error?.message}
        onRetry={() => void queries.municipalities.refetch()}
        onApply={setFilters}
      />
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-slate-600" aria-live="polite">
            Exibindo{" "}
            <strong className="font-semibold text-slate-900">{name}</strong> ·{" "}
            <strong className="font-semibold text-slate-900">
              {periodLabel(filters)}
            </strong>
          </p>
          <p className="mt-2 text-[11px] text-slate-500">
            Acesso gratuito · Indicadores principais e gráficos básicos
          </p>
        </div>
        <PublicExport access={access} filters={filters} />
      </div>
      <PublicIndicators values={queries.values} companies={queries.companies} />
      <section
        aria-label="Detalhamento gráfico"
        className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"
      >
        <PublicChart query={queries.values} kind="value" />
        <PublicChart query={queries.companies} kind="companies" />
      </section>
      <p className="text-xs leading-5 text-slate-500">
        Fonte: despesas empenhadas municipais (TCE-CE), disponibilizadas pelo
        Atlas. ME e EPP são somadas nos indicadores MPE. A categoria “Não
        informado” permanece incluída no total.
      </p>
      <section
        className="panel border-l-2 border-l-blue-600 p-5"
        aria-label="Recursos do plano Gestor Público"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-blue-600">
              PLANO GESTOR PÚBLICO
              {access.simulated ? " · ASSINATURA SIMULADA" : ""}
            </p>
            <h2 className="mt-2 text-base font-medium">
              Aprofunde sua leitura dos dados.
            </h2>
          </div>
          <Link href="/#planos" className="text-link text-xs">
            Ver plano <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          {[
            { label: "Análises detalhadas", href: "/gestor/dashboard" },
            {
              label: "Gráficos e indicadores adicionais",
              href: "/gestor/territorio",
            },
          ].map((item) =>
            access.premium ? (
              <Link
                key={item.label}
                href={item.href}
                className="btn-secondary text-xs"
              >
                {item.label}
                <ArrowUpRight size={14} />
              </Link>
            ) : (
              <button
                type="button"
                key={item.label}
                onClick={() => setFeature(item.label)}
                className="btn-secondary text-xs"
              >
                <LockKeyhole size={13} />
                {item.label}
                <span className="text-[10px] text-blue-600">Assinatura</span>
              </button>
            ),
          )}
        </div>
      </section>
      <PremiumPrompt
        open={!!feature}
        onOpenChange={(open) => {
          if (!open) setFeature("");
        }}
        feature={feature}
      />
    </div>
  );
}
