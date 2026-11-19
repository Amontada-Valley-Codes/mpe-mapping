"use server";
import { z } from "zod";
import { requireRole } from "@/features/auth/server/session";
import { http } from "@/shared/lib/http";

/** Panorama das licitações publicadas no PNCP, igual nos dois modos. */
export type PainelLicitacoes = {
  /** Janela lida, em dias (a mesma da lista de oportunidades). */
  dias: number;
  total: number;
  valorEstimado: number | null;
  ticketMedio: number | null;
  /** % das licitações com valor estimado de até R$ 80 mil (faixa exclusiva de ME/EPP). */
  ateOitentaMil: number | null;
  prazoMedioPropostaDias: number | null;
  /** As modalidades com mais licitações, da maior para a menor. */
  modalidades: { nome: string; quantidade: number; valor: number }[];
};

const DIAS = 90;
const num = z.number().nullable();
const kpisSchema = z.object({
  data: z.object({
    total_licitacoes: z.number(),
    valor_estimado_total: num,
    ticket_medio_estimado: num,
    percentual_ate_80_mil: num,
    prazo_medio_proposta_dias: num,
  }),
});
const modalidadesSchema = z.object({
  data: z.array(
    z.object({
      modalidade_nome: z.string().nullable(),
      quantidade_licitacoes: z.number(),
      valor_estimado: z.number().nullable(),
    }),
  ),
});

/** Dados reais do PNCP nos dois modos, como a lista de oportunidades. */
export async function getPainelLicitacoes(): Promise<PainelLicitacoes> {
  await requireRole(["empresa"]);
  const desde = new Date(Date.now() - DIAS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const [kpis, modalidades] = await Promise.all([
    http(`/dashboard/pncp/kpis?data_inicio=${desde}`),
    http(`/dashboard/pncp/analise/modalidade?data_inicio=${desde}`),
  ]);
  const k = kpisSchema.parse(kpis).data;
  return {
    dias: DIAS,
    total: k.total_licitacoes,
    valorEstimado: k.valor_estimado_total,
    ticketMedio: k.ticket_medio_estimado,
    ateOitentaMil: k.percentual_ate_80_mil,
    prazoMedioPropostaDias: k.prazo_medio_proposta_dias,
    modalidades: modalidadesSchema
      .parse(modalidades)
      .data.map((m) => ({
        nome: m.modalidade_nome ?? "Sem modalidade",
        quantidade: m.quantidade_licitacoes,
        valor: m.valor_estimado ?? 0,
      }))
      .sort((a, b) => b.quantidade - a.quantidade)
      .slice(0, 5),
  };
}
