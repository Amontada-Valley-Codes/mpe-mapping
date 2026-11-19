"use server";
import { z } from "zod";
import { getToken, requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { http } from "@/shared/lib/http";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { fromPncp } from "./pncp";
import type { Opportunity } from "./types";

// /alertas/acompanhadas (módulo de alertas, por empresa): a oportunidade é
// identificada pelo número de controle do PNCP.
const acompanhadasSchema = z.object({
  data: z.object({ numerosControlePncp: z.array(z.string()) }),
});
const ID = /^[\w.:/-]{1,120}$/;
const NUMERO_CONTROLE_PNCP = /^\d{14}-\d{1,3}-\d{1,10}\/\d{4}$/;
/** Limite de acompanhadas por empresa no backend. */
const LIMITE_ACOMPANHADAS = 100;

async function authed() {
  return { token: (await getToken()) ?? undefined };
}

const paginaPncpSchema = z.object({
  data: z.object({ total: z.number(), licitacoes: z.array(z.unknown()) }),
});
/** Janela de publicação lida do PNCP. */
const DIAS_PNCP = 90;
/**
 * Modalidades com disputa, lidas cada uma à parte: inexigibilidade (9) fica de
 * fora porque nunca tem prazo de proposta e, sozinha, gastava ~1/4 do que era lido.
 */
const MODALIDADES = [6, 8, 4, 5, 7, 12, 11, 3, 1, 13, 2, 10];
/**
 * Páginas de 100 por modalidade. Pregão (6) e dispensa (8) são as que mais
 * publicam; com estas, a lista cobre os 90 dias.
 */
const PAGINAS: Partial<Record<number, number>> = { 6: 6, 8: 3 };

/**
 * Licitações reais do PNCP, nos dois modos (a rota é pública): no modo de
 * exemplo só a conta e o acompanhamento são fictícios.
 */
export async function getOpportunities(): Promise<Opportunity[]> {
  await requireRole(["empresa"]);
  // shortcut: lê até ~2.000 licitações (as modalidades com disputa dos últimos 90 dias) e filtra na tela; se a base crescer além disso, passar busca e filtros para a rota.
  const desde = new Date(Date.now() - DIAS_PNCP * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const pagina = async (modalidade: number, n: number) =>
    paginaPncpSchema.parse(
      await http(
        `/dashboard/pncp/licitacoes?data_inicio=${desde}&modalidade=${modalidade}&tamanho=100&pagina=${n}`,
      ),
    ).data;
  // Cada modalidade: a primeira página diz o total; as outras vêm juntas. Todas em paralelo.
  const porModalidade = await Promise.all(
    MODALIDADES.map(async (m) => {
      const primeira = await pagina(m, 1);
      const ultima = Math.min(PAGINAS[m] ?? 2, Math.ceil(primeira.total / 100));
      const resto = await Promise.all(
        Array.from({ length: Math.max(0, ultima - 1) }, (_, i) => pagina(m, i + 2)),
      );
      return [primeira, ...resto];
    }),
  );
  return porModalidade
    .flat()
    .flatMap((p) => p.licitacoes.flatMap((item) => fromPncp(item) ?? []));
}
export async function setOpportunitySaved(id: string, saved: boolean) {
  await requireRole(["empresa"]);
  if (!ID.test(id) || typeof saved !== "boolean")
    throw new Error("Dados inválidos.");
  if (env.USE_MOCK_AUTH) return { saved };
  if (saved)
    await http("/alertas/acompanhadas", {
      method: "POST",
      body: { numeroControlePncp: id },
      headers: await csrfHeaders(),
    });
  else
    await http(
      `/alertas/acompanhadas?numeroControlePncp=${encodeURIComponent(id)}`,
      { method: "DELETE", headers: await csrfHeaders() },
    );
  return { saved };
}
export async function getSavedOpportunities(): Promise<string[]> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH) return [];
  return acompanhadasSchema.parse(
    await http("/alertas/acompanhadas", await authed()),
  ).data.numerosControlePncp;
}
/** Leva para o servidor as acompanhadas que estavam só no navegador. */
export async function importSavedOpportunities(ids: string[]) {
  await requireRole(["empresa"]);
  const valid = [...new Set(ids)].filter((id) => ID.test(id)).slice(0, 500);
  if (env.USE_MOCK_AUTH) return valid;
  // Não há rota de importação: acompanha um por um. Só números do PNCP valem.
  const headers = await csrfHeaders();
  for (const id of valid
    .filter((v) => NUMERO_CONTROLE_PNCP.test(v))
    .slice(0, LIMITE_ACOMPANHADAS))
    await http("/alertas/acompanhadas", {
      method: "POST",
      body: { numeroControlePncp: id },
      headers,
    }).catch(() => undefined);
  return getSavedOpportunities();
}
