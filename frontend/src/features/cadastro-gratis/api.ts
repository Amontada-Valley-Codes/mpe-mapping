"use server";
import { z } from "zod";
import { env } from "@/shared/config/env";
import { HttpError, http } from "@/shared/lib/http";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { authApi } from "@/features/auth/api/auth.api";
import { startMockSession } from "@/features/auth/server/mock-session";

const signupSchema = z
  .object({
    nome: z.string().trim().min(2, "Informe o seu nome.").max(150),
    email: z.string().trim().email("Informe um e-mail válido.").max(254),
    senha: z
      .string()
      .min(8, "A senha precisa ter pelo menos 8 caracteres.")
      .max(128, "A senha pode ter no máximo 128 caracteres."),
    // Vazio só vale para quem vem pelo Gestor Público (ele vê todos os municípios).
    codigoMunicipio: z
      .string()
      .regex(/^[\w-]{1,10}$/, "Escolha o seu município.")
      .or(z.literal("")),
    plano: z.literal("gestor").optional(),
  })
  .refine((v) => v.plano === "gestor" || v.codigoMunicipio !== "", {
    message: "Escolha o seu município.",
    path: ["codigoMunicipio"],
  });

export type SignupInput = z.infer<typeof signupSchema>;
export type Result =
  { ok: true } | { ok: false; message: string; field?: keyof SignupInput };
/** Cadastro feito; `entrou` diz se a sessão já foi aberta. */
export type SignupResult =
  | { ok: true; entrou: boolean }
  | { ok: false; message: string; field?: keyof SignupInput };

const tokenSchema = z.string().min(10).max(512);

function failure(
  error: unknown,
  fallback: string,
): Extract<Result, { ok: false }> {
  if (error instanceof HttpError) {
    if (error.status === 429)
      return {
        ok: false,
        message: "Muitas tentativas. Aguarde um minuto e tente de novo.",
      };
    if (error.status === 409)
      return { ok: false, message: error.message, field: "email" };
    if (error.status === 400) return { ok: false, message: error.message };
  }
  return { ok: false, message: fallback };
}

/** Cria a conta grátis (já ativa) e abre a sessão: a pessoa entra direto. */
export async function signUpFree(input: SignupInput): Promise<SignupResult> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      message: issue.message,
      field: issue.path[0] as keyof SignupInput,
    };
  }
  // Modo de exemplo: não há backend; entra com a conta grátis de exemplo.
  if (env.USE_MOCK_AUTH) {
    await startMockSession("cadastrado");
    return { ok: true, entrou: true };
  }
  try {
    const { plano, codigoMunicipio, ...dados } = parsed.data;
    void plano;
    await http("/cadastro-leve", {
      method: "POST",
      // O backend aceita sem município; string vazia ele recusaria.
      body: codigoMunicipio ? { ...dados, codigoMunicipio } : dados,
      headers: await csrfHeaders(),
    });
  } catch (error) {
    return failure(
      error,
      "Não foi possível criar a conta agora. Tente novamente.",
    );
  }
  try {
    await authApi.login(parsed.data.email, parsed.data.senha);
    return { ok: true, entrou: true };
  } catch {
    // A conta foi criada; se o login automático falhar, a pessoa entra pela tela de login.
    return { ok: true, entrou: false };
  }
}

export async function confirmEmail(token: string): Promise<Result> {
  if (!tokenSchema.safeParse(token).success)
    return { ok: false, message: "Link de confirmação inválido ou expirado." };
  if (env.USE_MOCK_AUTH) return { ok: true };
  try {
    await http("/cadastro-leve/confirmar-email", {
      method: "POST",
      body: { token },
      headers: await csrfHeaders(),
    });
    return { ok: true };
  } catch (error) {
    return failure(error, "Não foi possível confirmar agora. Tente novamente.");
  }
}

/** Manda o link de troca de senha. A resposta é igual exista ou não a conta. */
export async function requestPasswordReset(email: string): Promise<Result> {
  const parsed = signupSchema.shape.email.safeParse(email);
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0].message };
  if (env.USE_MOCK_AUTH) return { ok: true };
  try {
    await http("/auth/esqueci-senha", {
      method: "POST",
      body: { email: parsed.data },
      headers: await csrfHeaders(),
    });
    return { ok: true };
  } catch (error) {
    return failure(error, "Não foi possível enviar agora. Tente novamente.");
  }
}

/** Cria a senha nova com o token do link do e-mail. */
export async function resetPassword(
  token: string,
  senha: string,
): Promise<Result> {
  if (!tokenSchema.safeParse(token).success)
    return { ok: false, message: "Este link de troca de senha não vale mais. Peça um novo." };
  const parsed = signupSchema.shape.senha.safeParse(senha);
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0].message };
  if (env.USE_MOCK_AUTH) return { ok: true };
  try {
    await http("/auth/redefinir-senha", {
      method: "POST",
      body: { token, senha: parsed.data },
      headers: await csrfHeaders(),
    });
    return { ok: true };
  } catch (error) {
    return failure(error, "Não foi possível trocar a senha agora. Tente novamente.");
  }
}

export async function unsubscribe(token: string): Promise<Result> {
  if (!tokenSchema.safeParse(token).success)
    return { ok: false, message: "Link de descadastro inválido." };
  if (env.USE_MOCK_AUTH) return { ok: true };
  try {
    await http("/cadastro-leve/descadastrar", {
      method: "POST",
      body: { token },
      headers: await csrfHeaders(),
    });
    return { ok: true };
  } catch (error) {
    return failure(
      error,
      "Não foi possível descadastrar agora. Tente novamente.",
    );
  }
}
