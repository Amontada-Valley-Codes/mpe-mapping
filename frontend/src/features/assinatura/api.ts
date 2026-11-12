"use server";
import { z } from "zod";
import { authApi } from "@/features/auth/api/auth.api";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { getToken, requireRole } from "@/features/auth/server/session";
import { readPublicPlans } from "@/features/planos/public";
import { env } from "@/shared/config/env";
import { HttpError, http } from "@/shared/lib/http";
import { mockAssinaturas } from "./mock-store";
import { proximaCobranca, valorDoCiclo, type Periodicidade } from "./periodo";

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
      // Backend antigo não manda: era sempre mensal.
      periodicidade: z.enum(["MENSAL", "ANUAL"]).catch("MENSAL"),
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
  periodicidade: Periodicidade;
  /** Valor de cada cobrança (a mensalidade, ou o ano no anual). */
  valorDoCiclo: number;
  /** Datas em ISO. */
  ativadaEm: string | null;
  proximaCobranca: string | null;
  acessoAte: string | null;
};

const ID = /^[\w-]{1,80}$/;

export type StartResult =
  { ok: true; url: string } | { ok: false; message: string };

/**
 * Conta grátis assina o Gestor Público. Devolve o link de pagamento do
 * Mercado Pago (ou, em teste, a tela de pagamento simulado).
 */
export async function startSubscription(
  periodicidade: Periodicidade = "MENSAL",
): Promise<StartResult> {
  const user = await requireRole(["cadastrado"]);
  // Server action: o valor vem do navegador e precisa ser conferido.
  if (periodicidade !== "MENSAL" && periodicidade !== "ANUAL")
    return { ok: false, message: "Escolha o plano mensal ou o anual." };
  if (env.USE_MOCK_AUTH) {
    const preco =
      (await readPublicPlans()).find((p) => p.codigo === "GESTOR")
        ?.precoMensal ?? 0;
    const id = mockAssinaturas.iniciar(user.id, preco, periodicidade);
    return { ok: true, url: `/assinar/retorno?assinatura=${id}&simulado=1` };
  }
  try {
    const { data } = iniciarSchema.parse(
      await http("/assinaturas", {
        method: "POST",
        headers: await csrfHeaders(),
        body: { periodicidade },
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
      periodicidade: a.periodicidade,
      valorDoCiclo: valorDoCiclo(a.precoMensal, a.periodicidade),
      ativadaEm: a.ativadaEm?.toISOString() ?? null,
      proximaCobranca:
        a.status === "ATIVA" && a.ativadaEm
          ? proximaCobranca(
              a.ativadaEm,
              new Date(),
              a.periodicidade,
            ).toISOString()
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
        valorDoCiclo: valorDoCiclo(r.precoMensal, r.periodicidade),
        ativadaEm: r.ativadaEm ?? null,
        proximaCobranca: r.proximaCobranca ?? null,
        acessoAte: r.acessoAte ?? null,
      }
    : null;
}

export type CancelResult =
  { ok: true; acessoAte: string } | { ok: false; message: string };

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
