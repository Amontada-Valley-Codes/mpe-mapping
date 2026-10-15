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
      className="min-w-0 rounded-2xl border border-line bg-white p-6"
      aria-label="Resultados da comparação"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Comparação entre municípios</h2>
          <p className="mt-1 max-w-2xl text-[15px] text-muted-foreground">
            {metric.description}
          </p>
        </div>
        <label className="field no-print sm:w-72">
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
            <div className="grid gap-6">
              {failed.length > 0 && (
                <div
                  role="alert"
                  className="rounded-xl bg-amber-tint p-4 text-[15px] text-amber-ink"
                >
                  Comparação incompleta:{" "}
                  {failed
                    .map((r) => names.get(r.municipality) ?? r.municipality)
                    .join(", ")}{" "}
                  sem resposta. Os demais municípios continuam visíveis.{" "}
                  <button
                    className="font-semibold underline"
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
                      className="rounded-xl bg-canvas p-4"
                    >
                      <h3 className="flex items-center gap-2 font-sans text-[15px] font-semibold tracking-normal">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ background: comparisonColors[i] }}
                        />
                        {names.get(r.municipality) ?? r.municipality}
                      </h3>
                      <p className="ds-display mt-2 text-2xl font-semibold break-words tabular-nums">
                        {r.ok
                          ? formatComparison(
                              r.points[0]?.values[metric.key],
                              metric.unit,
                            )
                          : "Indisponível"}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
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
                <p className="rounded-xl bg-canvas p-6 text-center text-[15px]">
                  {failed.length === results.length
                    ? "Não foi possível comparar os municípios neste momento."
                    : "Sem dados para este indicador no período selecionado."}
                </p>
              )}
              <h3 className="font-sans text-[15px] font-semibold tracking-normal">
                Valores por município
              </h3>
              <div
                className="-mt-3 max-h-96 overflow-auto rounded-xl border border-line"
                tabIndex={0}
                aria-label="Tabela comparativa"
              >
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-canvas">
                    <tr>
                      <th className="px-4 py-3 font-semibold">
                        {section === "overview"
                          ? "Indicador"
                          : "Categoria / período"}
                      </th>
                      {results.map((r) => (
                        <th key={r.municipality} className="min-w-36 px-4 py-3 font-semibold">
                          {names.get(r.municipality) ?? r.municipality}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section === "overview"
                      ? comparisonMetrics.overview.map((m) => (
                          <tr key={m.key} className="border-t border-line">
                            <th
                              scope="row"
                              className="min-w-52 px-4 py-3 font-normal"
                            >
                              {m.label}{" "}
                              {m.unit === "%" && (
                                <p className="mt-1 text-sm text-muted-foreground">
                                  {m.description}
                                </p>
                              )}
                            </th>
                            {results.map((r) => (
                              <td
                                key={r.municipality}
                                className="px-4 py-3 tabular-nums"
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
                            className="border-t border-line"
                          >
                            <th
                              scope="row"
                              className="min-w-44 px-4 py-3 font-normal"
                            >
                              {row.category}
                            </th>
                            {results.map((r) => (
                              <td
                                key={r.municipality}
                                className="px-4 py-3 tabular-nums"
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
              <p className="text-sm text-muted-foreground">
                “Sem dados” indica ausência na fonte, nunca valor zero. Os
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
