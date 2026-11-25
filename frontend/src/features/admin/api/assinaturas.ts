"use server";
import { z } from "zod";
import { getToken, requireRole } from "@/features/auth/server/session";
import { http } from "@/shared/lib/http";
import type { Cobranca } from "../store";

type Situacao = Cobranca["situacao"];

export type PaginaAssinaturas = {
  itens: Cobranca[];
  total: number;
  /** Na base inteira (sem filtros): para as abas. */
  porSituacao: Partial<Record<Situacao, number>> & { todas: number };
  /** Ativas e receita mensal de cada plano, na base inteira. */
  ativasPorPlano: Record<Cobranca["plano"], { quantidade: number; receita: number }>;
};

const status = z.enum(["PENDENTE", "ATIVA", "PAUSADA", "CANCELADA"]);
const plano = z.object({ quantidade: z.number(), receitaMensal: z.number() });
const paginaSchema = z.object({
  data: z.object({
    itens: z.array(
      z.object({
        id: z.string(),
        planoCodigo: z.enum(["GESTOR", "EMPRESA"]),
        status,
        precoMensal: z.coerce.number(),
        stripeSubscriptionId: z.string().nullable(),
        fimDoPeriodo: z.string().nullable(),
        encerradaEm: z.string().nullable(),
        cliente: z.string(),
      }),
    ),
    total: z.number(),
    porStatus: z.record(status, z.number()),
    ativasPorPlano: z.object({ GESTOR: plano, EMPRESA: plano }),
  }),
});

const SITUACAO = {
  ATIVA: "ativa",
  PENDENTE: "pendente",
  // Renovação recusada: o Stripe ainda tenta cobrar.
  PAUSADA: "recusado",
  CANCELADA: "cancelada",
} as const satisfies Record<string, Situacao>;
const DA_SITUACAO: Partial<Record<Situacao, string>> = {
  ativa: "ATIVA",
  pendente: "PENDENTE",
  recusado: "PAUSADA",
  cancelada: "CANCELADA",
};

const dataBR = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");

/** Uma página das assinaturas, no formato da tela (o mesmo dos dados de exemplo). */
export async function listarAssinaturasAdmin(filtro: {
  pagina: number;
  limite: number;
  busca?: string;
  situacao?: Situacao | "";
}): Promise<PaginaAssinaturas> {
  await requireRole(["admin"]);
  const q = new URLSearchParams({
    pagina: String(Math.max(1, Math.trunc(filtro.pagina))),
    limite: String(Math.min(100, Math.max(1, Math.trunc(filtro.limite)))),
  });
  const busca = filtro.busca?.trim().slice(0, 100);
  if (busca) q.set("busca", busca);
  const st = filtro.situacao && DA_SITUACAO[filtro.situacao];
  if (st) q.set("status", st);
  const { data } = paginaSchema.parse(
    await http(`/admin/assinaturas?${q}`, {
      token: (await getToken()) ?? undefined,
    }),
  );
  const porSituacao: PaginaAssinaturas["porSituacao"] = { todas: 0 };
  for (const [s, n] of Object.entries(data.porStatus)) {
    porSituacao[SITUACAO[s as keyof typeof SITUACAO]] = n;
    porSituacao.todas += n;
  }
  return {
    total: data.total,
    porSituacao,
    ativasPorPlano: {
      empresa: {
        quantidade: data.ativasPorPlano.EMPRESA.quantidade,
        receita: data.ativasPorPlano.EMPRESA.receitaMensal,
      },
      gestor: {
        quantidade: data.ativasPorPlano.GESTOR.quantidade,
        receita: data.ativasPorPlano.GESTOR.receitaMensal,
      },
    },
    itens: data.itens.map((a) => ({
      id: a.id,
      cliente: a.cliente,
      plano: a.planoCodigo === "EMPRESA" ? "empresa" : "gestor",
      // Valor mensal equivalente (no anual, o ano dividido pelos meses pagos).
      valor: a.precoMensal,
      forma: a.stripeSubscriptionId ? "Cartão (Stripe)" : "—",
      situacao: SITUACAO[a.status],
      prox:
        a.status === "ATIVA" && a.fimDoPeriodo
          ? dataBR(a.fimDoPeriodo)
          : a.status === "PENDENTE"
            ? "Aguardando o pagamento"
            : a.status === "PAUSADA"
              ? "O Stripe tenta de novo"
              : a.encerradaEm && new Date(a.encerradaEm) > new Date()
                ? `Acesso até ${dataBR(a.encerradaEm)}`
                : "Encerrada",
    })),
  };
}
