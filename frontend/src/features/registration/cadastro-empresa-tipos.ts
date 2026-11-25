import { z } from "zod";

export type Resposta<T = null> =
  { ok: true; data: T } | { ok: false; message: string; field?: string };

/** O cadastro exige só o cartão CNPJ. */
export const TIPOS_DOCUMENTO = ["CARTAO_CNPJ"] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

export const statusSchema = z.object({
  data: z.object({
    statusCadastro: z.string(),
    empresa: z.object({
      cnpj: z.string(),
      razaoSocial: z.string().nullable(),
      nomeFantasia: z.string().nullable(),
      situacaoCadastral: z.string().nullable(),
      municipio: z.string().nullable(),
      uf: z.string().nullable(),
    }),
    documentos: z.array(
      z.object({
        tipo: z.string(),
        situacao: z.enum([
          "NAO_ENVIADO",
          "EM_PROCESSAMENTO",
          "LIDO",
          "ILEGIVEL",
          "REJEITADO",
        ]),
      }),
    ),
    correcoesPendentes: z.array(
      z.object({
        tipoDocumento: z.string().nullable(),
        motivo: z.string().nullable(),
      }),
    ),
    motivoRejeicao: z.string().nullable(),
  }),
});
export type StatusCadastroEmpresa = z.infer<typeof statusSchema>["data"];
export type SituacaoDocumento =
  StatusCadastroEmpresa["documentos"][number]["situacao"];
