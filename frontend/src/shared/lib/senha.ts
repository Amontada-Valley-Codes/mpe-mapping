import { z } from "zod";

/**
 * Requisitos da senha forte, na ordem em que aparecem na tela. A mesma regra
 * do backend (@SenhaForte): vale onde a senha é criada ou trocada.
 */
export const REQUISITOS_SENHA = [
  { rotulo: "8 ou mais caracteres", ok: (s: string) => s.length >= 8 },
  { rotulo: "Uma letra maiúscula", ok: (s: string) => /\p{Lu}/u.test(s) },
  { rotulo: "Uma letra minúscula", ok: (s: string) => /\p{Ll}/u.test(s) },
  { rotulo: "Um número", ok: (s: string) => /\p{N}/u.test(s) },
  { rotulo: "Um símbolo (ex.: ! @ # $)", ok: (s: string) => /[^\p{L}\p{N}]/u.test(s) },
] as const;

export const MENSAGEM_SENHA_FRACA =
  "A senha precisa de 8 ou mais caracteres, com letra maiúscula, minúscula, número e símbolo.";

export const senhaForte = z
  .string()
  .max(128, "A senha pode ter no máximo 128 caracteres.")
  .refine((s) => REQUISITOS_SENHA.every((r) => r.ok(s)), MENSAGEM_SENHA_FRACA);
