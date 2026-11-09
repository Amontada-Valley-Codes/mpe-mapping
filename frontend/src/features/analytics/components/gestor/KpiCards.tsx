"use client";
import { TriangleAlert } from "lucide-react";
import type { PublicFilters } from "../../public-contracts";
import {
  formatKpi,
  KPI_AJUDA,
  KPI_NOME,
  kpiPorChave,
} from "../../execucao-contracts";
import { pct } from "../../gestor-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import { Kpi, KpiSkeleton } from "./ui";

/**
 * Cartões dos indicadores da API de dados, com a fórmula em texto e o aviso
 * de cobertura cadastral quando o porte de muita gente não é conhecido.
 */
export function KpiCards({
  filters,
  chaves,
  label,
}: {
  filters: PublicFilters;
  chaves: readonly string[];
  label: string;
}) {
  const kpis = useGestorQuery("kpis", filters);

  if (kpis.isPending)
    return (
      <section aria-label={label} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {chaves.map((c) => (
          <KpiSkeleton key={c} label={label} />
        ))}
      </section>
    );
  // Sem indicadores (erro ou recorte vazio): os outros blocos explicam.
  if (!kpis.data) return null;

  const r = kpis.data;
  return (
    <section aria-label={label} className="flex flex-col gap-3">
      {r.alerta_cobertura && (
        <p
          role="note"
          className="flex gap-2.5 rounded-xl bg-[#fff4e5] p-3.5 text-[15px] text-[#5c3a00]"
        >
          <TriangleAlert size={20} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            Só {r.cobertura_cadastral != null ? pct(r.cobertura_cadastral) : "parte"} do
            valor pago tem o porte da empresa conhecido. As participações de ME e EPP
            podem estar distorcidas.
          </span>
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {chaves.map((chave) => {
          const k = kpiPorChave(r, chave);
          if (!k) return null;
          return (
            <Kpi
              key={chave}
              label={KPI_NOME[chave] ?? k.nome}
              value={formatKpi(k)}
              note={
                <>
                  {KPI_AJUDA[chave] ?? k.formula}
                  <span className="sr-only"> Fórmula: {k.formula}</span>
                </>
              }
            />
          );
        })}
      </div>
      <p className="text-sm text-muted-foreground">{r.ressalva}</p>
    </section>
  );
}
