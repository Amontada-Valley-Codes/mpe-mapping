"use server";
import { redirect } from "next/navigation";
import { authApi, persistSession } from "@/features/auth/api/auth.api";
import { readSessionCookies } from "@/features/auth/api/contracts";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { getToken } from "@/features/auth/server/session";
import { HttpError, http, request } from "@/shared/lib/http";
import { documentError } from "./schemas/company-schema";
import {
  cnpjStepSchema,
  responsibleStepSchema,
} from "./schemas/registration-schemas";
import {
  TIPOS_DOCUMENTO,
  statusSchema,
  type Resposta,
  type StatusCadastroEmpresa,
} from "./cadastro-empresa-tipos";

// Cadastro de empresa com o backend: conta e CNPJ, conferir os dados, cartão
// CNPJ e aprovação automática. A sessão é limitada ao cadastro até lá.

function falha(erro: unknown, padrao: string): { ok: false; message: string } {
  if (erro instanceof HttpError) {
    if (erro.status === 429)
      return {
        ok: false,
        message: "Muitas tentativas. Aguarde um minuto e tente de novo.",
      };
    if (erro.status < 500) return { ok: false, message: erro.message };
  }
  return { ok: false, message: padrao };
}

/** Cria o responsável e a empresa (o backend busca os dados pelo CNPJ). */
export async function iniciarCadastroEmpresa(input: {
  responsavelNome: string;
  email: string;
  senha: string;
  confirmarSenha: string;
  cnpj: string;
}): Promise<Resposta> {
  const conta = responsibleStepSchema.safeParse(input);
  const cnpj = cnpjStepSchema.safeParse(input);
  const problema = conta.error?.issues[0] ?? cnpj.error?.issues[0];
  if (problema || !conta.data || !cnpj.data)
    return {
      ok: false,
      message: problema?.message ?? "Confira os dados.",
      field: String(problema?.path[0] ?? ""),
    };
  try {
    const { headers } = await request("/mpe/cadastro", {
      method: "POST",
      headers: await csrfHeaders(),
      body: {
        responsavelNome: conta.data.responsavelNome,
        email: conta.data.email,
        senha: conta.data.senha,
        cnpj: cnpj.data.cnpj,
      },
    });
    // Sessão limitada ao cadastro: só as rotas do cadastro aceitam.
    await persistSession(readSessionCookies(headers));
    return { ok: true, data: null };
  } catch (erro) {
    return falha(
      erro,
      "Não foi possível criar o cadastro agora. Tente de novo.",
    );
  }
}

export async function statusCadastroEmpresa(): Promise<
  Resposta<StatusCadastroEmpresa>
> {
  try {
    const r = statusSchema.parse(
      await http("/mpe/cadastro/status", {
        token: (await getToken()) ?? undefined,
      }),
    );
    return { ok: true, data: r.data };
  } catch (erro) {
    return falha(erro, "Não foi possível consultar o cadastro agora.");
  }
}

/** Os dados do CNPJ estão certos: o cadastro passa para os documentos. */
export async function confirmarDadosEmpresa(): Promise<Resposta> {
  try {
    await http("/mpe/cadastro/confirmar", {
      method: "POST",
      headers: await csrfHeaders(),
    });
    return { ok: true, data: null };
  } catch (erro) {
    return falha(erro, "Não foi possível confirmar agora. Tente de novo.");
  }
}

/** Envia o cartão CNPJ (PDF, JPG ou PNG de até 10 MB). */
export async function enviarDocumentoEmpresa(
  form: FormData,
): Promise<Resposta> {
  const tipo = String(form.get("tipo"));
  const arquivo = form.get("arquivo");
  if (!(TIPOS_DOCUMENTO as readonly string[]).includes(tipo))
    return { ok: false, message: "Tipo de documento inválido." };
  const invalido = documentError(arquivo instanceof File ? arquivo : null);
  if (invalido || !(arquivo instanceof File))
    return { ok: false, message: invalido ?? "Arquivo inválido." };
  const corpo = new FormData();
  corpo.set("arquivo", arquivo, arquivo.name);
  try {
    await http(`/mpe/documentos/${tipo}`, {
      method: "POST",
      headers: await csrfHeaders(),
      body: corpo,
    });
    return { ok: true, data: null };
  } catch (erro) {
    return falha(
      erro,
      "Não foi possível enviar o documento agora. Tente de novo.",
    );
  }
}

/**
 * Cadastro aprovado: o usuário já está ATIVO, então renovar a sessão troca a
 * sessão limitada por uma completa e a empresa vai direto para o pagamento.
 */
export async function irParaPagamento(): Promise<Resposta> {
  try {
    await authApi.refresh();
  } catch (erro) {
    return falha(erro, "Não foi possível abrir o pagamento agora.");
  }
  redirect("/checkout");
}
