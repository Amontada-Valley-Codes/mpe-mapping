"use server";
import { z } from "zod";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { http } from "@/shared/lib/http";
import {
  companyChartSchema,
  valueChartSchema,
  publicQuery,
} from "../public-contracts";
import { monthlySchema } from "../contracts";
import {
  comparisonInputSchema,
  comparisonSectionSchema,
  overviewPoints,
  singleMunicipalityFilters,
  type ComparisonInput,
  type ComparisonSection,
  type ComparisonResult,
} from "../comparison-contracts";
const amount = z.number().finite();
const annualSchema = z.object({
  data: z.array(
    z.object({
      ano: z.number().int(),
      share_mpe: amount.nullable(),
    }),
  ),
});
const originSchema = z.object({
  data: z.array(
    z.object({
      municipio_empresa: z.string().nullable(),
      uf_empresa: z.string().nullable(),
      valor_pago: amount,
      percentual_valor: amount.nullable(),
    }),
  ),
});
const natureSchema = z.object({
  data: z.array(
    z.object({
      elemento: z.string(),
      categoria: z.string(),
      valor_pago: amount,
      percentual_total: amount.nullable(),
    }),
  ),
});
export async function getMunicipalComparison(
  section: ComparisonSection,
  input: ComparisonInput,
): Promise<
  { ok: true; data: ComparisonResult[] } | { ok: false; message: string }
> {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false,
      message: "Comparação disponível no plano Gestor Público.",
    };
  const parsed = comparisonInputSchema.safeParse(input);
  if (!parsed.success || !comparisonSectionSchema.safeParse(section).success)
    return {
      ok: false,
      message:
        "Selecione de dois a quatro municípios diferentes e revise o período.",
    };
  const data: ComparisonResult[] = [];
  for (
    let offset = 0;
    offset < parsed.data.municipalities.length;
    offset += 2
  ) {
    const batch = await Promise.all(
      parsed.data.municipalities
        .slice(offset, offset + 2)
        .map(async (municipality): Promise<ComparisonResult> => {
          try {
            const query = publicQuery(
              singleMunicipalityFilters(parsed.data, municipality),
            );
            if (section === "overview") {
              const [values, companies] = await Promise.all([
                http("/dashboard/graficos/valor-por-porte?" + query),
                http("/dashboard/graficos/empresas-por-porte?" + query),
              ]);
              return {
                ok: true,
                municipality,
                points: overviewPoints(
                  valueChartSchema.parse(values),
                  companyChartSchema.parse(companies),
                ),
              };
            }
            if (section === "evolution") {
              const [monthly, annual] = await Promise.all([
                http("/dashboard/analise/mensal?" + query),
                http("/dashboard/analise/anual?" + query),
              ]);
              return {
                ok: true,
                municipality,
                points: [
                  ...monthlySchema
                    .parse(monthly)
                    .data.map((r) => ({
                      category: r.mes,
                      values: { monthlyValue: r.valor_total },
                    })),
                  ...annualSchema
                    .parse(annual)
                    .data.map((r) => ({
                      category: String(r.ano),
                      values: { annualShare: r.share_mpe },
                    })),
                ],
              };
            }
            if (section === "origin") {
              const rows = originSchema.parse(
                await http("/dashboard/analise/origem-municipio?" + query),
              ).data;
              return {
                ok: true,
                municipality,
                points: rows.map((r) => ({
                  category:
                    (r.municipio_empresa ?? "Não informado") +
                    " / " +
                    (r.uf_empresa ?? "UF não informada"),
                  values: {
                    value: r.valor_pago,
                    share: r.percentual_valor,
                  },
                })),
              };
            }
            const rows = natureSchema.parse(
              await http("/dashboard/analise/natureza?" + query),
            ).data;
            return {
              ok: true,
              municipality,
              points: rows.map((r) => ({
                category: r.elemento + " · " + r.categoria,
                values: { value: r.valor_pago, share: r.percentual_total },
              })),
            };
          } catch {
            return {
              ok: false,
              municipality,
              message: "Consulta indisponível. Tente novamente.",
            };
          }
        }),
    );
    data.push(...batch);
  }
  return { ok: true, data };
}
