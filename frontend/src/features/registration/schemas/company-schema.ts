import { z } from "zod";
import { cnpjStepSchema, cnaesStepSchema } from "./registration-schemas";
export const companyDetailsSchema = cnpjStepSchema.extend({
  name: z.string().trim().min(3, "Informe a razão social."),
  tradeName: z.string().trim(),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => /^\d{10,11}$/.test(v.replace(/\D/g, "")),
      "Informe um telefone com DDD.",
    ),
});
export const companyProfileSchema = z.object({
  area: z.string().trim().min(2, "Informe a área de atuação."),
  activities: z.string().trim().min(3, "Descreva as atividades da empresa."),
  cnae: z
    .string()
    .refine(
      (v) =>
        cnaesStepSchema.safeParse({ cnaes: v.split(",").map((s) => s.trim()) })
          .success,
      "Informe de 1 a 10 CNAEs válidos, sem repetições, separados por vírgulas.",
    ),
  city: z.string().trim().min(2, "Informe o município."),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Informe a sigla do estado."),
  size: z.enum(["ME", "EPP", "Outros"]),
});
export function documentError(file: File | null): string | undefined {
  if (!file) return "Selecione o documento da empresa.";
  if (
    !file.size ||
    file.size > 10 * 1024 * 1024 ||
    !["application/pdf", "image/jpeg", "image/png"].includes(file.type)
  )
    return "Selecione um PDF, JPG ou PNG de até 10 MB.";
}
