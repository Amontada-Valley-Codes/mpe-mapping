import { NOTA_LONGA } from "./natureza";
import {
  comparisonMetrics,
  type ComparisonInput,
  type ComparisonResult,
  type ComparisonSection,
} from "./comparison-contracts";
import { periodLabel } from "./public-contracts";
export function comparisonCsv(
  section: ComparisonSection,
  input: ComparisonInput,
  results: ComparisonResult[],
) {
  const cell = (v: string | number) => {
    const raw = String(v);
    return (
      '"' +
      (/^[=+@\-\t\r\n]/.test(raw) ? "'" + raw : raw).replaceAll('"', '""') +
      '"'
    );
  };
  const rows: (string | number)[][] = [
    ["Atlas — Comparação entre municípios"],
    ["Período", periodLabel(input.period)],
    ["Municípios", input.municipalities.join(", ")],
    [
      "Código do município",
      "Categoria / período",
      "Indicador",
      "Valor",
      "Unidade",
    ],
  ];
  for (const result of results) {
    if (!result.ok) throw new Error("Comparação incompleta.");
    for (const point of result.points)
      for (const metric of comparisonMetrics[section]) {
        if (!Object.hasOwn(point.values, metric.key)) continue;
        rows.push([
          result.municipality,
          point.category,
          metric.label,
          point.values[metric.key] === null
            ? "Sem dados"
            : String(point.values[metric.key]).replace(".", ","),
          metric.unit,
        ]);
      }
  }
  rows.push([], [NOTA_LONGA]);
  return "\uFEFF" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}
