import { z } from "zod";
import { mesesNovos, municipiosNovos, portesNovos } from "./dados-novos";
const amount = z.number().finite().nonnegative();
const count = z.number().int().nonnegative();
export const filterSchema = z.object({
  year: z.number().int().min(1990).max(2100),
  municipality: z.string().max(30).default(""),
});
export type LiveFilters = z.infer<typeof filterSchema>;
export function dashboardQuery(filters: LiveFilters) {
  const input = filterSchema.parse(filters);
  const params = new URLSearchParams({
    ano_inicio: String(input.year),
    ano_fim: String(input.year),
  });
  if (input.municipality) params.set("municipio_codigo", input.municipality);
  return params.toString();
}
export const municipalitiesSchema = z.object({
  data: z.object({
    elements: z.array(
      z.object({ codigo_municipio: z.string(), nome_municipio: z.string() }),
    ),
  }),
});
const metrics = {
  valor_total: amount,
  quantidade_itens: count,
  quantidade_licitacoes: count,
  percentual_financeiro: amount,
};
export const monthlySchema = z.preprocess(
  mesesNovos,
  z.object({
    data: z.array(
      z.object({ ...metrics, mes: z.string().regex(/^\d{4}-\d{2}$/) }),
    ),
  }),
);
export const participationSchema = z.preprocess(
  portesNovos,
  z.object({
    data: z.array(z.object({ ...metrics, tipo_empresa: z.string() })),
  }),
);
export const territorySchema = z.preprocess(
  municipiosNovos,
  z.object({
    data: z.array(z.object({ ...metrics, codigo_municipio: z.string() })),
  }),
);
export type MonthlyRecord = z.infer<typeof monthlySchema>["data"][number];
export type ParticipationRecord = z.infer<
  typeof participationSchema
>["data"][number];
export type TerritoryRecord = z.infer<typeof territorySchema>["data"][number];
