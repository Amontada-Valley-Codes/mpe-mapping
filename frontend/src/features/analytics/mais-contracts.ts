import { z } from "zod";

// Análises da API de dados que o painel do Gestor passou a mostrar
// (execução, estornos, concentração, faixas de valor, setor, perfil das MPEs,
// função de governo, novos fornecedores, sazonalidade e indícios para revisão).
// O backend devolve { data: [...] }; cada esquema já entrega a lista.

const numero = z.number().finite();
const talvez = numero.nullable().optional().transform((v) => v ?? null);
const texto = z.string().nullable().optional().transform((v) => v ?? null);

function lista<T extends z.ZodTypeAny>(item: T) {
  return z.object({ data: z.array(item) }).transform((v) => v.data);
}

/** Pago ÷ empenhado, por porte. */
export const execucaoSchema = lista(
  z.object({
    grupo: z.string(),
    qtd_empenhos: talvez,
    valor_empenhado: talvez,
    valor_pago: talvez,
    taxa_execucao: talvez,
  }),
);
export type ExecucaoRecord = z.infer<typeof execucaoSchema>[number];

/** Estornado ÷ pago bruto, por porte. */
export const estornosSchema = lista(
  z.object({
    grupo: z.string(),
    qtd_estornos: talvez,
    valor_estornado: talvez,
    taxa_estorno: talvez,
  }),
);

/** Concentração: no geral (grupo GERAL) e em cada natureza. */
export const concentracaoSchema = lista(
  z.object({
    grupo: z.string(),
    qtd_fornecedores: talvez,
    valor_pago: talvez,
    hhi: talvez,
    cnpjs_para_80_percentual: talvez,
    percentual_top10: talvez,
  }),
);

/** Empenhos por faixa de valor e porte. */
export const faixasSchema = lista(
  z.object({
    faixa: z.string(),
    porte: texto,
    qtd_empenhos: talvez,
    valor_pago: talvez,
    ate_80_mil: z.boolean().nullable().optional(),
  }),
);

/** Valor pago por divisão da CNAE do fornecedor e porte. */
export const setorSchema = lista(
  z.object({
    cnae_divisao: texto,
    nome_divisao: texto,
    porte: texto,
    valor_pago: talvez,
    qtd_fornecedores: talvez,
  }),
);

/** Perfil das MPEs pagas: idade, Simples e MEI. */
export const perfilSchema = lista(
  z.object({
    dimensao: z.string(),
    categoria: z.string(),
    fornecedores: talvez,
    percentual_fornecedores: talvez,
  }),
);

/** Valor e participação das MPEs por função de governo. */
export const funcaoSchema = lista(
  z.object({
    funcao: texto,
    valor_pago: talvez,
    valor_mpe: talvez,
    share_mpe: talvez,
  }),
);

/** Fornecedores novos e retidos, por ano e porte. */
export const novosSchema = lista(
  z.object({
    ano: numero,
    porte: texto,
    fornecedores: talvez,
    novos: talvez,
    retidos: talvez,
    taxa_retencao: talvez,
  }),
);

/** Quanto de cada porte é pago em cada trimestre. */
export const sazonalidadeSchema = lista(
  z.object({
    porte: texto,
    trimestre: numero,
    valor_pago: talvez,
    percentual_no_porte: talvez,
  }),
);

/** Indícios para revisão humana (não são conclusões). */
export const alertasSchema = lista(
  z.object({
    tipo: z.string(),
    cnpj: texto,
    razao_social: texto,
    porte: texto,
    situacao_cadastral: texto,
    qtd_pagamentos: talvez,
    valor_pago: talvez,
  }),
);
export type AlertaRecord = z.infer<typeof alertasSchema>[number];
