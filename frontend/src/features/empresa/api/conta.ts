"use server";
import { z } from "zod";
import { getToken, requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { http } from "@/shared/lib/http";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { ETIQUETAS, LIMITE_ETIQUETAS } from "../etiquetas";
import type { AlertPrefs } from "../store";

const tagsSchema = z.object({
  data: z.object({
    selecionadas: z.array(z.string()),
    disponiveis: z.array(z.string()),
    limite: z.number().int().positive(),
  }),
});
// /alertas/preferencias (módulo de alertas, por empresa).
const alertsSchema = z.object({
  data: z.object({
    ativo: z.boolean(),
    frequencia: z.enum(["DIARIA", "SEMANAL"]),
  }),
});
export type TagsInfo = z.infer<typeof tagsSchema>["data"];

async function authed() {
  return { token: (await getToken()) ?? undefined };
}

/** No modo de exemplo, o que está salvo fica no navegador (store). */
export async function getTags(): Promise<TagsInfo> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH)
    return { selecionadas: [], disponiveis: ETIQUETAS, limite: LIMITE_ETIQUETAS };
  return tagsSchema.parse(await http("/empresa/etiquetas", await authed())).data;
}

export async function saveTags(etiquetas: string[]): Promise<TagsInfo> {
  await requireRole(["empresa"]);
  const unique = [...new Set(etiquetas)];
  if (env.USE_MOCK_AUTH) {
    if (unique.some((t) => !ETIQUETAS.includes(t)))
      throw new Error("Etiqueta fora da lista.");
    if (unique.length > LIMITE_ETIQUETAS)
      throw new Error(`Escolha até ${LIMITE_ETIQUETAS} etiquetas.`);
    return { selecionadas: unique, disponiveis: ETIQUETAS, limite: LIMITE_ETIQUETAS };
  }
  return tagsSchema.parse(
    await http("/empresa/etiquetas", {
      method: "PUT",
      body: { etiquetas: unique },
      headers: await csrfHeaders(),
    }),
  ).data;
}

export async function getAlerts(): Promise<AlertPrefs> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH)
    return { ativo: false, frequencia: "DIARIA" };
  return alertsSchema.parse(
    await http("/alertas/preferencias", await authed()),
  ).data;
}

export async function saveAlerts(prefs: AlertPrefs): Promise<AlertPrefs> {
  await requireRole(["empresa"]);
  const parsed = alertsSchema.shape.data.parse(prefs);
  if (env.USE_MOCK_AUTH) return parsed;
  return alertsSchema.parse(
    await http("/alertas/preferencias", {
      method: "PUT",
      body: parsed,
      headers: await csrfHeaders(),
    }),
  ).data;
}
