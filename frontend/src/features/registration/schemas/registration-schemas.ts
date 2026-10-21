import { z } from "zod";

export function normalizeCnpj(value: string): string {
  return value.replace(/\D/g, "");
}

function calculateCnpjDigit(base: string, weights: readonly number[]): number {
  const sum = weights.reduce((total, weight, index) => {
    return total + Number(base[index]) * weight;
  }, 0);

  const remainder = sum % 11;

  return remainder < 2 ? 0 : 11 - remainder;
}

export function isValidCnpj(value: string): boolean {
  const cnpj = normalizeCnpj(value);

  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) {
    return false;
  }

  const firstDigit = calculateCnpjDigit(
    cnpj.slice(0, 12),
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );

  const secondDigit = calculateCnpjDigit(
    `${cnpj.slice(0, 12)}${firstDigit}`,
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );

  return cnpj.endsWith(`${firstDigit}${secondDigit}`);
}

const cnpjField = z
  .string()
  .trim()
  .transform(normalizeCnpj)
  .refine((value) => value.length === 14, {
    message: "Informe os 14 números do CNPJ.",
  })
  .refine(isValidCnpj, {
    message: "Informe um CNPJ válido.",
  });

const responsibleNameField = z
  .string()
  .trim()
  .min(3, "Informe o nome completo do responsável.")
  .max(120, "O nome deve possuir no máximo 120 caracteres.");

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email("Informe um e-mail válido.")
  .max(254, "O e-mail deve possuir no máximo 254 caracteres.");

const passwordField = z
  .string()
  .min(8, "A senha deve possuir pelo menos 8 caracteres.")
  .max(72, "A senha deve possuir no máximo 72 caracteres.")
  .regex(/[a-z]/, "A senha deve possuir uma letra minúscula.")
  .regex(/[A-Z]/, "A senha deve possuir uma letra maiúscula.")
  .regex(/[0-9]/, "A senha deve possuir um número.")
  .regex(/[^A-Za-z0-9]/, "A senha deve possuir um caractere especial.");

export const cnpjStepSchema = z.object({
  cnpj: cnpjField,
});

export const responsibleStepSchema = z
  .object({
    responsavelNome: responsibleNameField,
    email: emailField,
    senha: passwordField,
    confirmarSenha: z.string(),
  })
  .superRefine((data, context) => {
    if (data.senha !== data.confirmarSenha) {
      context.addIssue({
        code: "custom",
        path: ["confirmarSenha"],
        message: "As senhas não são iguais.",
      });
    }
  });

export const createRegistrationSchema = z.object({
  cnpj: cnpjField,
  responsavelNome: responsibleNameField,
  email: emailField,
  senha: passwordField,
});

const cnaeField = z
  .string()
  .trim()
  .transform((value) => value.replace(/\D/g, ""))
  .refine((value) => value.length === 7, {
    message: "Informe um CNAE válido (7 dígitos).",
  });

export const cnaesStepSchema = z.object({
  cnaes: z
    .array(cnaeField)
    .min(1, "Informe ao menos um CNAE.")
    .max(10, "Informe no máximo 10 CNAEs.")
    .refine((valores) => new Set(valores).size === valores.length, {
      message: "Há CNAEs repetidos na lista.",
    }),
});

export const municipiosStepSchema = z.object({
  municipiosInteresse: z
    .array(
      z.object({
        codigoIbge: z.string().trim().min(1),
        nome: z.string().trim().min(1),
      }),
    )
    .min(1, "Selecione ao menos um município de interesse.")
    .max(20, "Selecione no máximo 20 municípios.")
    .refine(
      (valores) =>
        new Set(valores.map((municipio) => municipio.codigoIbge)).size ===
        valores.length,
      { message: "Há municípios repetidos na lista." },
    ),
});

export const preferenciasStepSchema = z.object({
  limiteDiarioDigest: z
    .number({ message: "Informe um número válido." })
    .int("Informe um número inteiro.")
    .min(1, "O limite diário deve ser de pelo menos 1 oportunidade.")
    .max(50, "O limite diário deve ser de no máximo 50 oportunidades."),
});
