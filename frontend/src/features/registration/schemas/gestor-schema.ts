import { z } from "zod";
import { responsibleStepSchema } from "./registration-schemas";
export const gestorRegistrationSchema = responsibleStepSchema.and(
  z.object({
    orgao: z.string().trim().min(3, "Informe o órgão ou instituição."),
  }),
);
