"use server";
import { z } from "zod";
import { requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { HttpError, http } from "@/shared/lib/http";
import {
  annualSchema,
  diagnosticsSchema,
  qualitySummary,
} from "@/features/analytics/gestor-contracts";
import { municipiosNovos } from "@/features/analytics/dados-novos";

export type ServiceState = "ok" | "fora" | "desconhecido";
export type PlatformStatus = {
  verificadoEm: string;
  backend: { estado: ServiceState; host: string };
  dados: { estado: ServiceState };
};

/**
 * Situação dos dois serviços. O site só fala com o backend; o backend é quem
 * consulta a API de dados. Então: se o backend não responde, ele está fora; se
 * responde com erro 5xx ao pedir dados, a API de dados é que está fora.
 */
export async function getPlatformStatus(): Promise<PlatformStatus> {
  await requireRole(["admin"]);
  const host = new URL(env.API_URL).host;
  const verificadoEm = new Date().toISOString();
  try {
    await http("/dashboard/municipios", {
      signal: AbortSignal.timeout(20_000),
    });
    return {
      verificadoEm,
      backend: { estado: "ok", host },
      dados: { estado: "ok" },
    };
  } catch (e) {
    if (e instanceof HttpError)
      return {
        verificadoEm,
        backend: { estado: "ok", host },
        dados: { estado: e.status >= 500 ? "fora" : "desconhecido" },
      };
    return {
      verificadoEm,
      backend: { estado: "fora", host },
      dados: { estado: "desconhecido" },
    };
  }
}

const municipiosSchema = z.object({
  data: z.object({
    elements: z.array(z.object({ codigo_municipio: z.string() })),
  }),
});

const porMunicipioSchema = z.preprocess(
  municipiosNovos,
  z.object({
    data: z.array(
      z.object({ valor_total: z.coerce.number().nullable().optional() }),
    ),
  }),
);

export type DataBaseSummary = {
  /** Municípios na lista (todos do Ceará). */
  municipios: number;
  /** Municípios com compras registradas na base. */
  comDados: number | null;
  anos: number[];
  /** % do valor pago sem porte conhecido. */
  semPorte: number | null;
  /** Pagamentos na base. */
  analisados: number | null;
};

/** O que a API de dados tem hoje, para o painel do administrador. */
export async function getDataBaseSummary(): Promise<DataBaseSummary> {
  await requireRole(["admin"]);
  const [mun, porMunicipio, anual, diag] = await Promise.all([
    http("/dashboard/municipios").then((v) => municipiosSchema.parse(v)),
    http("/dashboard/analise/municipio")
      .then((v) => porMunicipioSchema.parse(v).data)
      .catch(() => null),
    http("/dashboard/analise/anual").then((v) => annualSchema.parse(v)),
    http("/dashboard/analise/diagnostico")
      .then((v) => qualitySummary(diagnosticsSchema.parse(v)))
      .catch(() => null),
  ]);
  return {
    municipios: mun.data.elements.length,
    comDados: porMunicipio
      ? porMunicipio.filter((r) => (r.valor_total ?? 0) > 0).length
      : null,
    anos: anual.filter((r) => (r.valor_total ?? 0) > 0).map((r) => r.ano),
    semPorte: diag?.unknownSizePct ?? null,
    analisados: diag?.payments ?? null,
  };
}
