"use client";
import { useState } from "react";
import { useMunicipalComparison } from "../hooks/useMunicipalComparison";
import {
  comparisonMetrics,
  comparisonColors,
  comparisonRows,
  formatComparison,
  type ComparisonInput,
  type ComparisonSection,
} from "../comparison-contracts";
import { QueryPanel } from "./QueryPanel";
import { ComparisonChart } from "./ComparisonChart";
export function MunicipalComparison({
  section,
  input,
  names,
}: {
  section: ComparisonSection;
  input: ComparisonInput;
  names: Map<string, string>;
}) {
  const [metricKey, setMetricKey] = useState(comparisonMetrics[section][0].key);
  const metric =
    comparisonMetrics[section].find((m) => m.key === metricKey) ??
    comparisonMetrics[section][0];
  const query = useMunicipalComparison(section, input);
  return (
    <section
      className="panel min-w-0 p-4 sm:p-5"
      aria-label="Resultados da comparação"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-medium">Comparação entre municípios</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
            {metric.description}
          </p>
        </div>
        <label className="field sm:max-w-72">
          Indicador comparado
          <select
            value={metric.key}
            onChange={(e) => setMetricKey(e.target.value)}
          >
            {comparisonMetrics[section].map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <QueryPanel query={query}>
        {(results) => {
          const failed = results.filter((r) => !r.ok);
          const rows = comparisonRows(results, metric.key, section);
          const hasData = rows.some((r) =>
            input.municipalities.some(
              (code) => typeof r[code as keyof typeof r] === "number",
            ),
          );
          return (
            <div className="space-y-4">
              {failed.length > 0 && (
                <div
                  role="alert"
                  className="border-l-2 border-amber-500 bg-amber-50 p-3 text-xs text-amber-900"
                >
                  Comparação incompleta:{" "}
                  {failed
                    .map((r) => names.get(r.municipality) ?? r.municipality)
                    .join(", ")}{" "}
                  sem resposta. Os demais municípios continuam visíveis.{" "}
                  <button
                    className="font-medium underline"
                    onClick={() => void query.refetch()}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}
              {section === "overview" && (
                <div className={"grid gap-3 sm:grid-cols-2 " + (results.length === 3 ? "xl:grid-cols-3" : results.length === 4 ? "xl:grid-cols-4" : "")}>
                  {results.map((r, i) => (
                    <article
                      key={r.municipality}
                      className="border border-slate-200 p-3"
                    >
                      <h3 className="flex items-center gap-2 text-xs font-medium">
                        <span
                          className="h-2 w-2 shrink-0"
                          style={{ background: comparisonColors[i] }}
                        />
                        {names.get(r.municipality) ?? r.municipality}
                      </h3>
                      <p className="mt-3 break-words text-xl font-semibold tabular-nums">
                        {r.ok
                          ? formatComparison(
                              r.points[0]?.values[metric.key],
                              metric.unit,
                            )
                          : "Indisponível"}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {metric.label}
                      </p>
                    </article>
                  ))}
                </div>
              )}
              {hasData ? (
                <ComparisonChart
                  results={results}
                  section={section}
                  metric={metric}
                  names={names}
                />
              ) : (
                <p className="py-8 text-center text-sm text-slate-500">
                  {failed.length === results.length
                    ? "Não foi possível comparar os municípios neste momento."
                    : "Sem dados para este indicador no período selecionado."}
                </p>
              )}
              <h3 className="border-t border-slate-100 pt-4 text-sm font-medium">
                Valores por município
              </h3>
              <div
                className="max-h-96 overflow-auto"
                tabIndex={0}
                aria-label="Tabela comparativa"
              >
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50">
                    <tr>
                      <th className="p-3">
                        {section === "overview"
                          ? "Indicador"
                          : "Categoria / período"}
                      </th>
                      {results.map((r) => (
                        <th key={r.municipality} className="min-w-36 p-3">
                          {names.get(r.municipality) ?? r.municipality}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section === "overview"
                      ? comparisonMetrics.overview.map((m) => (
                          <tr key={m.key} className="border-t border-slate-100">
                            <th
                              scope="row"
                              className="min-w-52 p-3 font-normal"
                            >
                              {m.label}{" "}
                              {m.unit === "%" && (
                                <p className="mt-1 text-[10px] text-slate-500">
                                  {m.description}
                                </p>
                              )}
                            </th>
                            {results.map((r) => (
                              <td
                                key={r.municipality}
                                className="p-3 tabular-nums"
                              >
                                {r.ok
                                  ? formatComparison(
                                      r.points[0]?.values[m.key],
                                      m.unit,
                                    )
                                  : "Indisponível"}
                              </td>
                            ))}
                          </tr>
                        ))
                      : rows.map((row) => (
                          <tr
                            key={row.category}
                            className="border-t border-slate-100"
                          >
                            <th
                              scope="row"
                              className="min-w-44 p-3 font-normal"
                            >
                              {row.category}
                            </th>
                            {results.map((r) => (
                              <td
                                key={r.municipality}
                                className="p-3 tabular-nums"
                              >
                                {!r.ok
                                  ? "Indisponível"
                                  : formatComparison(
                                      typeof row[
                                        r.municipality as keyof typeof row
                                      ] === "number"
                                        ? (row[
                                            r.municipality as keyof typeof row
                                          ] as number)
                                        : null,
                                      metric.unit,
                                    )}
                              </td>
                            ))}
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500">
                Sem dados indica ausência na fonte, nunca valor zero. Os
                percentuais usam o total de cada município, não a soma dos
                municípios comparados.
              </p>
            </div>
          );
        }}
      </QueryPanel>
    </section>
  );
}
