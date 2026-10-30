"use server";
import { z } from "zod";
import { getToken, requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { HttpError, http } from "@/shared/lib/http";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { mockPlans } from "./mock-store";
import { parsePrice, type CodigoPlano } from "./rules";
import {
  alteracaoSchema,
  planoAdminSchema,
  type AlteracaoPreco,
  type PlanoAdmin,
} from "./types";

async function authed() {
  return { token: (await getToken()) ?? undefined };
}

export async function getAdminPlans(): Promise<PlanoAdmin[]> {
  await requireRole(["admin"]);
  if (env.USE_MOCK_AUTH) return mockPlans.list();
  return z
    .object({ data: z.array(planoAdminSchema) })
    .parse(await http("/admin/planos", await authed())).data;
}

export async function getAdminPlan(
  codigo: CodigoPlano,
): Promise<{ plano: PlanoAdmin; historico: AlteracaoPreco[] }> {
  await requireRole(["admin"]);
  if (env.USE_MOCK_AUTH) {
    const plano = mockPlans.get(codigo);
    if (!plano) throw new Error("Plano não encontrado.");
    return { plano, historico: mockPlans.history(codigo) };
  }
  return z
    .object({
      data: z.object({
        plano: planoAdminSchema,
        historico: z.array(alteracaoSchema),
      }),
    })
    .parse(await http(`/admin/planos/${codigo}`, await authed())).data;
}

export type ChangePriceResult =
  | { ok: true; alteracao: AlteracaoPreco }
  | { ok: false; message: string };

/** Só o admin. O backend confere de novo o perfil e fala com o Mercado Pago. */
export async function changePlanPrice(
  codigo: CodigoPlano,
  precoTexto: string,
): Promise<ChangePriceResult> {
  const user = await requireRole(["admin"]);
  if (codigo !== "GESTOR" && codigo !== "EMPRESA")
    return { ok: false, message: "Plano inválido." };
  const preco = parsePrice(precoTexto);
  if (preco === null)
    return { ok: false, message: "Informe um preço válido, como 54,90." };
  try {
    const alteracao = env.USE_MOCK_AUTH
      ? mockPlans.change(codigo, preco, user.nome)
      : z
          .object({ data: alteracaoSchema })
          .parse(
            await http(`/admin/planos/${codigo}/preco`, {
              method: "PATCH",
              body: { precoMensal: preco },
              headers: await csrfHeaders(),
            }),
          ).data;
    return { ok: true, alteracao };
  } catch (e) {
    return {
      ok: false,
      message:
        e instanceof HttpError || e instanceof Error
          ? e.message
          : "Não foi possível alterar o preço.",
    };
  }
}
