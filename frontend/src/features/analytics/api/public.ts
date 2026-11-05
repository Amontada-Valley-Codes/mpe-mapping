"use server";
import { selectAnnualExpense } from "../expense-contracts";
import { http, isNotFound } from "@/shared/lib/http";
import {
  publicFiltersSchema,
  companyChartSchema,
  valueChartSchema,
  publicQuery,
  type PublicFilters,
} from "../public-contracts";
import type { ApiResult } from "./live";
import { hasNoPurchases } from "./no-purchases";
import type { SizeRecord } from "../public-contracts";
import {
  annualSchema,
  localShare,
  natureSchema,
  originKindSchema,
} from "../gestor-contracts";
import {
  seteElementos,
  totalSeteElementos,
  type ElementoDespesa,
} from "../natureza";
import { getSession } from "@/features/auth/server/session";

export async function getPublicSizeValues(
  filters: PublicFilters,
): Promise<ApiResult<SizeRecord[]>> {
  try {
    return {
      ok: true,
      data: valueChartSchema.parse(
        await http(
          "/dashboard/graficos/valor-por-porte?" + publicQuery(filters),
        ),
      ),
    };
  } catch {
    if (await hasNoPurchases(filters)) return { ok: true, data: [] };
    return {
      ok: false,
      message:
        "Não foi possível carregar os valores por porte. Tente novamente.",
    };
  }
}
export async function getPublicSizeCompanies(
  filters: PublicFilters,
): Promise<ApiResult<SizeRecord[]>> {
  try {
    return {
      ok: true,
      data: companyChartSchema.parse(
        await http(
          "/dashboard/graficos/empresas-por-porte?" + publicQuery(filters),
        ),
      ),
    };
  } catch {
    if (await hasNoPurchases(filters)) return { ok: true, data: [] };
    return {
      ok: false,
      message:
        "Não foi possível carregar as empresas por porte. Tente novamente.",
    };
  }
}

export async function getPublicAnnualExpense(
  filters: PublicFilters,
): Promise<ApiResult<number | null>> {
  try {
    const input = publicFiltersSchema.parse(filters);
    if (input.startYear === undefined || input.startYear !== input.endYear)
      return { ok: true, data: null };
    return {
      ok: true,
      data: selectAnnualExpense(
        await http("/dashboard/analise/anual?" + publicQuery(input)),
        input.startYear,
      ),
    };
  } catch {
    return {
      ok: false,
      message:
        "Não foi possível carregar o valor pago anual. Tente novamente.",
    };
  }
}

/** Anos com dados para o município (página pública, sem login). */
export async function getPublicYears(municipality: string): Promise<
  ApiResult<
    {
      ano: number;
      valor_total: number | null;
    }[]
  >
> {
  try {
    const query = municipality
      ? `?municipio_codigo=${encodeURIComponent(municipality)}`
      : "";
    return {
      ok: true,
      data: annualSchema.parse(await http("/dashboard/analise/anual" + query)),
    };
  } catch (error) {
    if (isNotFound(error)) return { ok: true, data: [] };
    return {
      ok: false,
      message: "Não foi possível carregar os anos disponíveis.",
    };
  }
}

/** Total pago no ano para a página pública. */
export async function getPublicYearTotals(
  filters: PublicFilters,
): Promise<ApiResult<{ value: number } | null>> {
  try {
    const input = publicFiltersSchema.parse(filters);
    const rows = annualSchema.parse(
      await http("/dashboard/analise/anual?" + publicQuery(input)),
    );
    if (!rows.length) return { ok: true, data: null };
    return {
      ok: true,
      data: {
        value: rows.reduce((s, r) => s + (r.valor_total ?? 0), 0),
      },
    };
  } catch (error) {
    if (isNotFound(error)) return { ok: true, data: null };
    return {
      ok: false,
      message: "Não foi possível carregar o valor total. Tente novamente.",
    };
  }
}

/**
 * Parte do valor paga a fornecedores do próprio município (0 a 100).
 * Usada na página inicial; precisa de um município escolhido.
 */
/** Última competência carregada na base ("2026-08"), para o selo "dados até". */
export async function getDataUpdate(): Promise<ApiResult<string | null>> {
  try {
    const body = await http<{ data?: { ultimaCompetencia?: string | null } }>(
      "/dashboard/atualizacao",
    );
    return { ok: true, data: body?.data?.ultimaCompetencia ?? null };
  } catch {
    return { ok: false, message: "Data da base indisponível." };
  }
}

/** Resultado que pode vir bloqueado para quem não tem conta. */
export type GatedResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; locked?: boolean };

const LOCKED = {
  ok: false,
  locked: true,
  message: "Crie sua conta grátis para ver.",
} as const;

async function readNature(filters: PublicFilters) {
  return natureSchema.parse(
    await http("/dashboard/analise/natureza?" + publicQuery(filters)),
  );
}

/** "Gasto com compras": soma só dos 7 elementos. Aberto a todos. */
export async function getPublicPurchases(
  filters: PublicFilters,
): Promise<ApiResult<{ valor: number; licitacoes: number } | null>> {
  try {
    const input = publicFiltersSchema.parse(filters);
    const total = totalSeteElementos(await readNature(input));
    return { ok: true, data: total.valor > 0 ? total : null };
  } catch {
    if (await hasNoPurchases(filters)) return { ok: true, data: null };
    return {
      ok: false,
      message: "Não foi possível carregar o gasto com compras. Tente novamente.",
    };
  }
}

/**
 * Os 7 elementos, com valor e percentual. Só para quem está logado: o
 * visitante recebe o aviso de bloqueio e nenhum número sai do servidor.
 */
export async function getPublicNature(
  filters: PublicFilters,
): Promise<GatedResult<ElementoDespesa[]>> {
  if (!(await getSession())) return LOCKED;
  try {
    return { ok: true, data: seteElementos(await readNature(filters)) };
  } catch {
    if (await hasNoPurchases(filters))
      return { ok: true, data: seteElementos([]) };
    return {
      ok: false,
      message: "Não foi possível carregar em que a prefeitura gasta.",
    };
  }
}

/** Parte do valor que ficou com fornecedores da cidade. Aberto a todos, como o gasto com compras. */
export async function getPublicLocalShare(
  filters: PublicFilters,
  /** Mantido por compatibilidade: a cidade é identificada pelo código IBGE. */
  _name?: string,
): Promise<GatedResult<number | null>> {
  void _name;
  try {
    const input = publicFiltersSchema.parse(filters);
    if (!input.municipality) return { ok: true, data: null };
    // LOCAL vem do serviço de dados (código IBGE da sede = o do município),
    // a mesma regra do KPI "Participação de MPEs locais".
    const rows = originKindSchema.parse(
      await http("/dashboard/analise/origem?" + publicQuery(input)),
    );
    return { ok: true, data: localShare(rows) };
  } catch (error) {
    if (isNotFound(error)) return { ok: true, data: null };
    return {
      ok: false,
      message: "Não foi possível carregar a origem dos fornecedores.",
    };
  }
}
