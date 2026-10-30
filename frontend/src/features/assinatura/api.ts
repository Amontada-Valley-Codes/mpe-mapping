"use server";
import { z } from "zod";
import { authApi } from "@/features/auth/api/auth.api";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { getToken, requireRole } from "@/features/auth/server/session";
import { readPublicPlans } from "@/features/planos/public";
import { env } from "@/shared/config/env";
import { HttpError, http } from "@/shared/lib/http";
import { mockAssinaturas } from "./mock-store";
import { proximaCobranca } from "./periodo";

export type StatusAssinatura = "PENDENTE" | "ATIVA" | "PAUSADA" | "CANCELADA";

const iniciarSchema = z.object({
  data: z.object({
    assinaturaId: z.string(),
    checkoutUrl: z.string().url(),
    simulado: z.boolean(),
  }),
});
const data = z.string().nullable().optional();
const minhaSchema = z.object({
  data: z
    .object({
      id: z.string(),
      status: z.enum(["PENDENTE", "ATIVA", "PAUSADA", "CANCELADA"]),
      precoMensal: z.coerce.number(),
      ativadaEm: data,
      proximaCobranca: data,
      acessoAte: data,
    })
    .nullable(),
});
const cancelarSchema = z.object({
  data: z.object({ acessoAte: z.string() }),
});

export type MinhaAssinatura = {
  id: string;
  status: StatusAssinatura;
  precoMensal: number;
  /** Datas em ISO. */
  ativadaEm: string | null;
  proximaCobranca: string | null;
  acessoAte: string | null;
};

const ID = /^[\w-]{1,80}$/;

export type StartResult =
  | { ok: true; url: string }
  | { ok: false; message: string };

/**
 * Conta grátis assina o Gestor Público. Devolve o link de pagamento do
 * Mercado Pago (ou, em teste, a tela de pagamento simulado).
 */
export async function startSubscription(): Promise<StartResult> {
  const user = await requireRole(["cadastrado"]);
  if (env.USE_MOCK_AUTH) {
    const preco =
      (await readPublicPlans()).find((p) => p.codigo === "GESTOR")
        ?.precoMensal ?? 0;
    const id = mockAssinaturas.iniciar(user.id, preco);
    return { ok: true, url: `/assinar/retorno?assinatura=${id}&simulado=1` };
  }
  try {
    const { data } = iniciarSchema.parse(
      await http("/assinaturas", {
        method: "POST",
        headers: await csrfHeaders(),
      }),
    );
    return { ok: true, url: data.checkoutUrl };
  } catch (e) {
    return {
      ok: false,
      message:
        e instanceof HttpError
          ? e.message
          : "Não foi possível abrir o pagamento agora. Tente de novo.",
    };
  }
}

export async function mySubscription(): Promise<MinhaAssinatura | null> {
  const user = await requireRole(["cadastrado", "gestor"]);
  if (env.USE_MOCK_AUTH) {
    const a = mockAssinaturas.minha(user.id);
    if (!a) return null;
    return {
      id: a.id,
      status: a.status,
      precoMensal: a.precoMensal,
      ativadaEm: a.ativadaEm?.toISOString() ?? null,
      proximaCobranca:
        a.status === "ATIVA" && a.ativadaEm
          ? proximaCobranca(a.ativadaEm, new Date()).toISOString()
          : null,
      acessoAte: a.acessoAte?.toISOString() ?? null,
    };
  }
  const r = minhaSchema.parse(
    await http("/assinaturas/minha", {
      token: (await getToken()) ?? undefined,
    }),
  ).data;
  return r
    ? {
        ...r,
        ativadaEm: r.ativadaEm ?? null,
        proximaCobranca: r.proximaCobranca ?? null,
        acessoAte: r.acessoAte ?? null,
      }
    : null;
}

export type CancelResult =
  | { ok: true; acessoAte: string }
  | { ok: false; message: string };

/**
 * Cancela pelo Atlas: o Mercado Pago para de cobrar e o acesso segue até o
 * fim do período já pago.
 */
export async function cancelSubscription(): Promise<CancelResult> {
  const user = await requireRole(["gestor"]);
  if (env.USE_MOCK_AUTH) {
    try {
      const a = mockAssinaturas.cancelar(user.id);
      return { ok: true, acessoAte: a.acessoAte!.toISOString() };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }
  try {
    const { data } = cancelarSchema.parse(
      await http("/assinaturas/cancelar", {
        method: "POST",
        headers: await csrfHeaders(),
      }),
    );
    return { ok: true, acessoAte: data.acessoAte };
  } catch (e) {
    return {
      ok: false,
      message:
        e instanceof HttpError
          ? e.message
          : "Não foi possível cancelar agora. Tente de novo.",
    };
  }
}

/** Só em teste: confirma o pagamento simulado. */
export async function simulatePayment(id: string): Promise<void> {
  const user = await requireRole(["cadastrado"]);
  if (!ID.test(id)) throw new Error("Assinatura inválida.");
  if (env.USE_MOCK_AUTH) {
    mockAssinaturas.ativar(id, user.id);
    return;
  }
  await http(`/assinaturas/${encodeURIComponent(id)}/simular-pagamento`, {
    method: "POST",
    headers: await csrfHeaders(),
  });
}

/**
 * Depois do pagamento a conta vira GESTOR no banco; renovar a sessão traz o
 * perfil novo sem precisar sair e entrar.
 */
export async function renewSession(): Promise<void> {
  if (env.USE_MOCK_AUTH) return;
  await authApi.refresh();
}
