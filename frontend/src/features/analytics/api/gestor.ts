"use server";
import type { z } from "zod";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { http, isNotFound } from "@/shared/lib/http";
import { publicQuery, type PublicFilters } from "../public-contracts";
import {
  annualSchema,
  averageSchema,
  diagnosticsSchema,
  municipalityShareSchema,
  natureSchema,
  originKindSchema,
  originSchema,
} from "../gestor-contracts";
import {
  fornecedoresSchema,
  kpisSchema,
  orgaosSchema,
  prazoSchema,
} from "../execucao-contracts";
import {
  alertasSchema,
  concentracaoSchema,
  estornosSchema,
  execucaoSchema,
  faixasSchema,
  funcaoSchema,
  novosSchema,
  perfilSchema,
  sazonalidadeSchema,
  setorSchema,
} from "../mais-contracts";
import type { ApiResult } from "./live";
import { hasNoPurchases } from "./no-purchases";

async function read<S extends z.ZodTypeAny>(
  path: string,
  filters: PublicFilters,
  schema: S,
  failure: string,
  /** Parâmetros a mais da análise (ex.: top=10). */
  extra = "",
): Promise<ApiResult<z.output<S>>> {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false,
      message: "Análise disponível no plano Gestor Público.",
    };
  try {
    return {
      ok: true,
      data: schema.parse(
        await http(
          `/dashboard/${path}?${[publicQuery(filters), extra].filter(Boolean).join("&")}`,
        ),
      ),
    };
  } catch (error) {
    // Recorte sem despesa nos indicadores (um objeto, não uma lista).
    if (isNotFound(error) && !schema.safeParse({ data: [] }).success)
      return { ok: false, message: "Não há pagamentos neste município e período." };
    // Recorte sem despesa: vazio, não erro.
    if (
      isNotFound(error) ||
      (path.startsWith("graficos/") && (await hasNoPurchases(filters)))
    )
      // Os gráficos do Gestor viram listas; sem compras, a lista é vazia.
      return { ok: true, data: [] as unknown as z.output<S> };
    return { ok: false, message: failure };
  }
}

export async function getGestorOrigin(filters: PublicFilters) {
  return read(
    "analise/origem-municipio",
    filters,
    originSchema,
    "Não foi possível carregar a origem dos fornecedores. Tente novamente.",
  );
}

/** Origem por categoria (LOCAL pelo código IBGE, CEARÁ, OUTRA UF, NÃO INFORMADO). */
export async function getGestorOriginKinds(filters: PublicFilters) {
  return read(
    "analise/origem",
    filters,
    originKindSchema,
    "Não foi possível carregar quanto ficou na cidade. Tente novamente.",
  );
}

/**
 * Participação de MPEs em todos os municípios, no período (o município do
 * filtro é ignorado: o mapa mostra o estado inteiro).
 */
export async function getGestorMunicipios(filters: PublicFilters) {
  return read(
    "analise/municipio",
    { ...filters, municipality: "" },
    municipalityShareSchema,
    "Não foi possível carregar a participação por município. Tente novamente.",
  );
}

/**
 * O mesmo, só com o valor de empresas de porte conhecido (ME, EPP e demais):
 * comparado ao total, mostra onde o porte ainda está em consulta.
 */
export async function getGestorMunicipiosPorteConhecido(
  filters: PublicFilters,
) {
  return read(
    "analise/municipio",
    { ...filters, municipality: "" },
    municipalityShareSchema,
    "Não foi possível conferir o porte das empresas por município.",
    "porte=ME&porte=EPP&porte=DEMAIS",
  );
}

export async function getGestorNature(filters: PublicFilters) {
  return read(
    "analise/natureza",
    filters,
    natureSchema,
    "Não foi possível carregar a natureza das despesas. Tente novamente.",
  );
}

export async function getGestorDiagnostics(filters: PublicFilters) {
  return read(
    "analise/diagnostico",
    filters,
    diagnosticsSchema,
    "Não foi possível carregar a qualidade dos dados. Tente novamente.",
  );
}

export async function getGestorAnnual(filters: PublicFilters) {
  return read(
    "analise/anual",
    filters,
    annualSchema,
    "Não foi possível carregar os totais por ano. Tente novamente.",
  );
}

export async function getGestorAverage(filters: PublicFilters) {
  return read(
    "graficos/valor-medio-por-empresa",
    filters,
    averageSchema,
    "Não foi possível carregar o valor médio por empresa. Tente novamente.",
  );
}

export async function getGestorKpis(filters: PublicFilters) {
  return read(
    "kpis",
    filters,
    kpisSchema,
    "Não foi possível carregar os indicadores. Tente novamente.",
  );
}

export async function getGestorOrgaos(filters: PublicFilters) {
  return read(
    "analise/orgao",
    filters,
    orgaosSchema,
    "Não foi possível carregar os órgãos. Tente novamente.",
  );
}

export async function getGestorFornecedores(filters: PublicFilters) {
  return read(
    "analise/fornecedores",
    filters,
    fornecedoresSchema,
    "Não foi possível carregar os fornecedores. Tente novamente.",
    "top=10",
  );
}

export async function getGestorPrazo(filters: PublicFilters) {
  return read(
    "analise/prazo",
    filters,
    prazoSchema,
    "Não foi possível carregar o prazo de pagamento. Tente novamente.",
  );
}

// ---------------------------------------------------------------- análises novas

export async function getGestorExecucao(filters: PublicFilters) {
  return read("analise/execucao", filters, execucaoSchema, "Não foi possível carregar o pago e o empenhado.");
}

export async function getGestorEstornos(filters: PublicFilters) {
  return read("analise/estornos", filters, estornosSchema, "Não foi possível carregar os estornos.");
}

export async function getGestorConcentracao(filters: PublicFilters) {
  return read("analise/concentracao", filters, concentracaoSchema, "Não foi possível carregar a concentração dos fornecedores.");
}

export async function getGestorFaixas(filters: PublicFilters) {
  return read("analise/faixas-valor", filters, faixasSchema, "Não foi possível carregar as faixas de valor.");
}

export async function getGestorSetor(filters: PublicFilters) {
  return read("analise/setor", filters, setorSchema, "Não foi possível carregar os setores dos fornecedores.");
}

export async function getGestorPerfilMpe(filters: PublicFilters) {
  return read("analise/perfil-mpe", filters, perfilSchema, "Não foi possível carregar o perfil das MPEs.");
}

export async function getGestorFuncao(filters: PublicFilters) {
  return read("analise/funcao", filters, funcaoSchema, "Não foi possível carregar as áreas de governo.");
}

export async function getGestorNovos(filters: PublicFilters) {
  return read("analise/novos-fornecedores", filters, novosSchema, "Não foi possível carregar os fornecedores novos.");
}

export async function getGestorSazonalidade(filters: PublicFilters) {
  return read("analise/sazonalidade", filters, sazonalidadeSchema, "Não foi possível carregar os pagamentos por trimestre.");
}

export async function getGestorAlertas(filters: PublicFilters) {
  return read("analise/alertas", filters, alertasSchema, "Não foi possível carregar os indícios para revisão.");
}
