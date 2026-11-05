import { z } from "zod";
import { cityName } from "./city-name";
const amount = z.number().finite().nonnegative();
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
      // O nome já sai escrito certo: nenhuma tela precisa refazer isso.
      z
        .object({ codigo_municipio: z.string(), nome_municipio: z.string() })
        .transform((m) => ({
          ...m,
          nome_municipio: cityName(m.codigo_municipio, m.nome_municipio),
        })),
    ),
  }),
});
// A API de dados mede pagamentos: as colunas novas são traduzidas aqui para o
// formato que as telas já usam (valor_total, percentual_financeiro...).
const share = (value: number, total: number) =>
  total > 0 ? (value / total) * 100 : 0;
const monthlyRows = z.array(
  z.object({
    ano_mes: z.string().regex(/^\d{4}-\d{2}$/),
    valor_pago: z.number().finite(),
  }),
);
/** A API devolve um mês por porte; somamos os portes de cada mês. */
export const monthlySchema = z.object({ data: monthlyRows }).transform((v) => {
  const byMonth = new Map<string, number>();
  for (const r of v.data)
    byMonth.set(r.ano_mes, (byMonth.get(r.ano_mes) ?? 0) + r.valor_pago);
  const total = [...byMonth.values()].reduce((s, n) => s + n, 0);
  return {
    data: [...byMonth]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([mes, valor]) => ({
        mes,
        valor_total: valor,
        percentual_financeiro: share(valor, total),
      })),
  };
});
export const participationSchema = z
  .object({
    data: z.array(
      z.object({
        porte: z.string(),
        valor_pago: amount,
        percentual_valor: amount,
      }),
    ),
  })
  .transform((v) => ({
    data: v.data.map((r) => ({
      tipo_empresa: r.porte,
      valor_total: r.valor_pago,
      percentual_financeiro: r.percentual_valor,
    })),
  }));
export const territorySchema = z
  .object({
    data: z.array(
      z.object({
        codigo_municipio: z.union([z.string(), z.number()]),
        valor_pago: amount,
        percentual_valor: amount,
      }),
    ),
  })
  .transform((v) => ({
    data: v.data.map((r) => ({
      codigo_municipio: String(r.codigo_municipio),
      valor_total: r.valor_pago,
      percentual_financeiro: r.percentual_valor,
    })),
  }));
export type MonthlyRecord = z.infer<typeof monthlySchema>["data"][number];
export type ParticipationRecord = z.infer<
  typeof participationSchema
>["data"][number];
export type TerritoryRecord = z.infer<typeof territorySchema>["data"][number];
