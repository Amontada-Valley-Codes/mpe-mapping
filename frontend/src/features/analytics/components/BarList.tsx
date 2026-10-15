"use client";
import { useState } from "react";

export type BarRow = { label: string; value: number | null; color?: string };

/**
 * Lista de barras horizontais: a forma padrão do Atlas para comparar
 * categorias com nomes longos. O valor fica escrito ao lado de cada barra.
 */
export function BarList({
  rows,
  format,
  color = "#1677ff",
  limit = 8,
  noun = "itens",
}: {
  rows: BarRow[];
  format: (value: number) => string;
  color?: string;
  limit?: number;
  noun?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const sorted = [...rows].sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const max = Math.max(...sorted.map((row) => row.value ?? 0), 0);
  const visible = expanded ? sorted : sorted.slice(0, limit);
  return (
    <div>
      <ul className="grid gap-3.5">
        {visible.map((row, index) => (
          <li key={row.label + index}>
            <div className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 text-[15px] break-words">
                {row.label}
              </span>
              <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                {row.value === null ? "Não informado" : format(row.value)}
              </span>
            </div>
            <div className="mt-1.5 h-2.5">
              {row.value !== null && max > 0 && (
                <div
                  className="h-full rounded-r-[4px]"
                  style={{
                    width: `${Math.max(0.6, (row.value / max) * 100)}%`,
                    backgroundColor: row.color ?? color,
                  }}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      {sorted.length > limit && (
        <button
          type="button"
          className="no-print mt-4 min-h-11 text-[15px] font-semibold text-primary hover:underline"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? "Mostrar menos"
            : `Mostrar todos os ${sorted.length} ${noun}`}
        </button>
      )}
    </div>
  );
}
