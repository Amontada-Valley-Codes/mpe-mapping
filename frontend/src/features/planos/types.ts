import { z } from "zod";

const codigo = z.enum(["GESTOR", "EMPRESA"]);
const money = z.coerce.number().nonnegative();

export const planoPublicoSchema = z.object({
  codigo,
  nome: z.string(),
  precoMensal: money,
});

export const planoAdminSchema = planoPublicoSchema.extend({
  mercadoPagoPlanoId: z.string().nullable(),
  atualizadoEm: z.string(),
});

export const alteracaoSchema = z.object({
  id: z.string(),
  planoCodigo: codigo,
  precoAnterior: money,
  precoNovo: money,
  tipo: z.enum(["REDUCAO", "AUMENTO"]),
  aplicaAssinantesEm: z.string(),
  statusGateway: z.enum(["CONFIRMADO", "NAO_CONFIGURADO"]),
  autorNome: z.string(),
  criadoEm: z.string(),
});

export type PlanoAdmin = z.infer<typeof planoAdminSchema>;
export type AlteracaoPreco = z.infer<typeof alteracaoSchema>;
