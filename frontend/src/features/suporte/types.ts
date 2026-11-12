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

export const CATEGORIAS_CHAMADO = [
  "DUVIDA",
  "PROBLEMA_TECNICO",
  "PROBLEMA_DADOS",
  "SUGESTAO",
] as const;
export type CategoriaChamado = (typeof CATEGORIAS_CHAMADO)[number];

export const CATEGORIA_LABEL: Record<CategoriaChamado, string> = {
  DUVIDA: "Dúvida",
  PROBLEMA_TECNICO: "Problema técnico",
  PROBLEMA_DADOS: "Problema nos dados",
  SUGESTAO: "Sugestão",
};

/** Compromisso de atendimento mostrado a quem abre chamado. */
export const ATENDIMENTO = {
  horario: "segunda a sexta, das 8h às 18h (horário de Fortaleza)",
  prazo: "até 1 dia útil",
};

export const resumoSchema = z.object({
  id: z.string(),
  usuarioId: z.string(),
  usuarioNome: z.string(),
  usuarioEmail: z.string(),
  assunto: z.string(),
  // Chamados antigos não têm categoria: contam como dúvida.
  categoria: z.enum(CATEGORIAS_CHAMADO).default("DUVIDA"),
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
