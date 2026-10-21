import { z } from "zod";
import { nullableNumericArray } from "./public-contracts";
export type DataValue =
  string | number | boolean | null | DataValue[] | { [key: string]: DataValue };
export const dataValueSchema: z.ZodType<DataValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(dataValueSchema),
    z.record(z.string(), dataValueSchema),
  ]),
);
export const analysisSchema = z
  .object({
    data: z.union([
      z.array(dataValueSchema),
      z.record(z.string(), dataValueSchema),
    ]),
  })
  .transform((v) => v.data);
const coordinates = z.union([
  z.array(z.union([z.string(), z.number().finite(), z.null()])),
  nullableNumericArray,
]);
const title = z
  .union([z.string(), z.object({ text: z.string().optional() })])
  .optional();
const trace = z
  .object({
    type: z.enum(["bar", "scatter", "pie"]),
    name: z.string().optional(),
    orientation: z.enum(["h", "v"]).optional(),
    x: coordinates.optional(),
    y: coordinates.optional(),
    labels: coordinates.optional(),
    values: z
      .union([z.array(z.number().finite().nullable()), nullableNumericArray])
      .optional(),
  })
  .superRefine((v, ctx) => {
    const labels =
      v.type === "pie" ? v.labels : v.orientation === "h" ? v.y : v.x;
    const values =
      v.type === "pie" ? v.values : v.orientation === "h" ? v.x : v.y;
    if (
      !labels ||
      !values ||
      labels.length !== values.length ||
      values.some((n) => n !== null && typeof n !== "number")
    )
      ctx.addIssue({
        code: "custom",
        message: "Formato de série não suportado.",
      });
  });
export const extendedChartSchema = z
  .object({
    data: z.object({
      data: z.array(trace),
      layout: z
        .object({
          title,
          barmode: z.string().optional(),
          xaxis: z.object({ title }).optional(),
          yaxis: z.object({ title }).optional(),
        })
        .optional(),
    }),
  })
  .transform((v) => ({
    title: cleanTitle(v.data.layout?.title),
    xTitle: cleanTitle(v.data.layout?.xaxis?.title),
    yTitle: cleanTitle(v.data.layout?.yaxis?.title),
    stacked:
      v.data.layout?.barmode === "stack" ||
      v.data.layout?.barmode === "relative",
    series: v.data.data.map((t, index) => {
      const labels = (
        t.type === "pie" ? t.labels : t.orientation === "h" ? t.y : t.x
      )!;
      const values = (
        t.type === "pie" ? t.values : t.orientation === "h" ? t.x : t.y
      )!;
      return {
        name: t.name || "Série " + (index + 1),
        type: t.type,
        points: labels.map((label, i) => ({
          label: label === null ? "Não informado" : String(label),
          value: values[i] as number | null,
        })),
      };
    }),
  }));
function cleanTitle(value: string | { text?: string } | undefined) {
  return (typeof value === "string" ? value : (value?.text ?? "")).replace(
    /<[^>]*>/g,
    "",
  );
}
export type ExtendedChart = z.infer<typeof extendedChartSchema>;
export type ResourceData =
  | { kind: "analysis"; value: DataValue }
  | { kind: "chart"; value: ExtendedChart };
