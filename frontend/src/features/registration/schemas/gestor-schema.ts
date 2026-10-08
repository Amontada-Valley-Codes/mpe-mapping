import { z } from "zod";
import { responsibleStepSchema } from "./registration-schemas";
export const gestorRegistrationSchema = responsibleStepSchema.and(
  z.object({
    orgao: z.string().trim().min(3, "Informe o órgão ou instituição."),
    cargo: z.string().trim().min(2, "Informe seu cargo."),
    municipio: z.string().trim().min(2, "Informe o município."),
    uf: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}$/, "Informe a sigla do estado."),
  }),
);
