import { z } from "zod";

export const STATUS_CHAMADO = ["ABERTO", "EM_ANDAMENTO", "RESOLVIDO"] as const;
export type StatusChamado = (typeof STATUS_CHAMADO)[number];

/** Status que a tela mostra. "Em andamento" ainda existe no banco, mas não aparece. */
export const STATUS_VISIVEIS = ["ABERTO", "RESOLVIDO"] as const;

export const STATUS_LABEL: Record<StatusChamado, string> = {
  ABERTO: "Aberto",
  EM_ANDAMENTO: "Aberto",
  RESOLVIDO: "Resolvido",
};

export const resumoSchema = z.object({
  id: z.string(),
  usuarioId: z.string(),
  usuarioNome: z.string(),
  usuarioEmail: z.string(),
  assunto: z.string(),
  status: z.enum(STATUS_CHAMADO),
  criadoEm: z.string(),
  atualizadoEm: z.string(),
});

export const chamadoSchema = resumoSchema.extend({
  mensagens: z.array(
    z.object({
      id: z.string(),
      autorId: z.string(),
      daEquipe: z.boolean(),
      texto: z.string(),
      criadoEm: z.string(),
    }),
  ),
});

export type ResumoChamado = z.infer<typeof resumoSchema>;
export type Chamado = z.infer<typeof chamadoSchema>;
