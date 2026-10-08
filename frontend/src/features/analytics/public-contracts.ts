import { z } from "zod";
export const publicFiltersSchema = z
  .object({
    municipality: z.string().max(30).default(""),
    startYear: z.number().int().min(1990).max(2100).optional(),
    endYear: z.number().int().min(1990).max(2100).optional(),
  })
  .refine(
    (v) => (v.startYear === undefined) === (v.endYear === undefined),
    "Informe os dois anos ou deixe ambos vazios.",
  )
  .refine(
    (v) =>
      v.startYear === undefined ||
      v.endYear === undefined ||
      v.startYear <= v.endYear,
    "O ano inicial deve ser menor ou igual ao final.",
  );
export type PublicFilters = z.infer<typeof publicFiltersSchema>;
export function publicQuery(filters: PublicFilters) {
  const input = publicFiltersSchema.parse(filters);
  const query = new URLSearchParams();
  if (input.municipality) query.set("municipio_codigo", input.municipality);
  if (input.startYear !== undefined)
    query.set("ano_inicio", String(input.startYear));
  if (input.endYear !== undefined) query.set("ano_fim", String(input.endYear));
  return query.toString();
}
const number = z.number().finite().nonnegative();
const encodedArray = z.object({
  dtype: z.enum(["f8", "f4", "i1", "i2", "i4", "u1", "u2", "u4"]),
  bdata: z.string(),
});
export const nullableNumericArray = z
  .union([z.array(z.number().finite().nullable()), encodedArray])
  .transform((input, ctx) => {
    if (Array.isArray(input)) return input;
    try {
      if (
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
          input.bdata,
        )
      )
        throw new Error();
      const bytes = Uint8Array.from(atob(input.bdata), (c) => c.charCodeAt(0));
      const size = Number(input.dtype[1]);
      if (bytes.length % size) throw new Error();
      const view = new DataView(bytes.buffer);
      const values = Array.from({ length: bytes.length / size }, (_, i) => {
        const offset = i * size;
        if (input.dtype === "f8") return view.getFloat64(offset, true);
        if (input.dtype === "f4") return view.getFloat32(offset, true);
        if (input.dtype === "i4") return view.getInt32(offset, true);
        if (input.dtype === "i2") return view.getInt16(offset, true);
        if (input.dtype === "i1") return view.getInt8(offset);
        if (input.dtype === "u4") return view.getUint32(offset, true);
        if (input.dtype === "u2") return view.getUint16(offset, true);
        return view.getUint8(offset);
      });
      return z
        .array(z.number().finite().nullable())
        .parse(values.map((v) => (Number.isNaN(v) ? null : v)));
    } catch {
      ctx.addIssue({ code: "custom", message: "Série numérica inválida." });
      return z.NEVER;
    }
  });
export const finiteNumericArray = nullableNumericArray.pipe(
  z.array(z.number().finite()),
);
const numericArray = finiteNumericArray.pipe(z.array(number));
export type SizeRecord = { label: string; value: number };
const barTrace = z
  .object({ type: z.literal("bar"), x: z.array(z.string()), y: numericArray })
  .refine((v) => v.x.length === v.y.length, "Séries de tamanho incompatível.");
const pieTrace = z
  .object({
    type: z.literal("pie"),
    labels: z.array(z.string()),
    values: numericArray,
  })
  .refine(
    (v) =>
      v.labels.length === v.values.length && v.values.every(Number.isInteger),
    "Contagem de empresas inválida.",
  );
export const valueChartSchema = z
  .object({ data: z.object({ data: z.array(barTrace).max(1) }) })
  .transform((v) => {
    const trace = v.data.data[0];
    return trace
      ? trace.x.map((label, i) => ({ label, value: trace.y[i] }))
      : [];
  });
export const companyChartSchema = z
  .object({ data: z.object({ data: z.array(pieTrace).max(1) }) })
  .transform((v) => {
    const trace = v.data.data[0];
    return trace
      ? trace.labels.map((label, i) => ({ label, value: trace.values[i] }))
      : [];
  });
export function sizeTotals(rows: SizeRecord[]) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const mpe = rows
    .filter((row) => ["ME", "EPP"].includes(row.label.trim().toUpperCase()))
    .reduce((sum, row) => sum + row.value, 0);
  return { total, mpe, percent: total > 0 ? (mpe / total) * 100 : null };
}
export function periodLabel(filters: PublicFilters) {
  return filters.startYear === undefined
    ? "Todo o período disponível"
    : filters.startYear === filters.endYear
      ? String(filters.startYear)
      : `${filters.startYear} a ${filters.endYear}`;
}
