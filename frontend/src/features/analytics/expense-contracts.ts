import { z } from "zod";
// Confirmed response from /dashboard/analise/anual. Select one year; never sum years.
export const annualExpenseSchema = z.object({
  data: z.array(
    z.object({
      ano: z.number().int(),
      valor_total: z.number().finite().nonnegative().nullable().optional(),
    }),
  ),
});
export function selectAnnualExpense(
  payload: unknown,
  year: number,
): number | null {
  const matches = annualExpenseSchema
    .parse(payload)
    .data.filter((row) => row.ano === year);
  return matches.length === 1 ? (matches[0].valor_total ?? null) : null;
}
