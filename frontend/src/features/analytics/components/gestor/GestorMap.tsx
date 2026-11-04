"use client";
import { useState } from "react";
import { inPeriod } from "../../gestor-contracts";
import type { MapMetric } from "../../mpe-map";
import { useGestorFilters } from "../GestorFiltersContext";
import { GestorFilterBar } from "./GestorFilterBar";
import { MunicipalityMap } from "./MunicipalityMap";
import { MunicipalitySummary } from "./MunicipalitySummary";
import { Panel } from "./ui";

const METRICS: { key: MapMetric; label: string }[] = [
  { key: "share", label: "% para micro e pequenas empresas" },
  { key: "value", label: "Valor pago" },
];

/**
 * Página do mapa do Ceará: um mapa só. A cor mostra a métrica escolhida e,
 * ao clicar numa cidade, o resumo dela aparece ao lado. O período é o mesmo
 * do resto do Gestor; o mapa sempre mostra o estado inteiro.
 */
export function GestorMap() {
  const { filters, setFilters } = useGestorFilters();
  const [metric, setMetric] = useState<MapMetric>("share");

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
          Mapa do Ceará
        </h1>
      </header>

      {/* Sem filtro de município: o mapa é o estado inteiro, e o município se
          escolhe clicando nele. */}
      <GestorFilterBar
        filters={filters}
        onChange={setFilters}
        showMunicipality={false}
      />

      <Panel
        id="t-mapa"
        title="Clique numa cidade para ver o resumo dela"
        description={`Despesa paga pelas prefeituras ${inPeriod(filters)}`}
        action={
          <div
            role="group"
            aria-label="O que a cor do mapa mostra"
            className="no-print flex flex-wrap gap-2"
          >
            {METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                aria-pressed={metric === m.key}
                onClick={() => setMetric(m.key)}
                className={`inline-flex min-h-11 items-center rounded-[10px] border px-4 text-[15px] font-semibold ${
                  metric === m.key
                    ? "border-ink bg-ink text-white"
                    : "border-[#a9b8c6] bg-white text-ink hover:border-ink hover:bg-canvas"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        }
      >
        <MunicipalityMap
          period={filters}
          metric={metric}
          renderDetail={(city, close) => (
            <MunicipalitySummary city={city} period={filters} onClose={close} />
          )}
        />
      </Panel>

      <p className="text-sm text-muted-foreground">
        Fonte: despesas pagas municipais (TCE-CE), organizadas pelo Atlas. Dado
        ausente na fonte não é tratado como zero.
      </p>
    </div>
  );
}
