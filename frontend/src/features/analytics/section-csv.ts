import { NOTA_LONGA } from "./natureza";
import {
  resources,
  sections,
  type ResourceId,
  type AnalyticsSection,
} from "./premium-catalog";
import type { DataValue, ResourceData } from "./extended-contracts";
import { periodLabel, type PublicFilters } from "./public-contracts";
function cell(value: string | number) {
  const raw = String(value);
  const safe = /^[=+@\-\t\r\n]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}
function flatten(value: DataValue, path = ""): (string | number)[][] {
  if (value !== null && typeof value === "object")
    return Object.entries(value).flatMap(([key, v]) =>
      flatten(v, path ? path + "." + key : key),
    );
  return [
    [
      path,
      value === null
        ? "Não informado"
        : typeof value === "boolean"
          ? value
            ? "Sim"
            : "Não"
          : typeof value === "number"
            ? String(value).replace(".", ",")
            : value,
    ],
  ];
}
export function sectionCsv(
  section: AnalyticsSection,
  filters: PublicFilters,
  blocks: { id: ResourceId; data: ResourceData }[],
  extra: { title: string; value: DataValue }[] = [],
) {
  const rows: (string | number)[][] = [
    ["Atlas — " + sections[section].title],
    ["Município", filters.municipality || "Todos os municípios"],
    ["Período", periodLabel(filters)],
  ];
  for (const { id, data } of blocks) {
    rows.push([], [resources[id].title]);
    if (data.kind === "analysis")
      rows.push(["Campo", "Valor"], ...flatten(data.value));
    else {
      rows.push(
        ["Série", "Categoria / período", "Valor informado"],
        [data.value.title, data.value.xTitle, data.value.yTitle],
      );
      for (const series of data.value.series)
        for (const point of series.points)
          rows.push([
            series.name,
            point.label,
            point.value === null
              ? "Não informado"
              : String(point.value).replace(".", ","),
          ]);
    }
  }
  for (const item of extra)
    rows.push([], [item.title], ["Campo", "Valor"], ...flatten(item.value));
  rows.push([], [NOTA_LONGA]);
  return "\uFEFF" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}
