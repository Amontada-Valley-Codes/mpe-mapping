import "server-only";
import { PLAN, PLANS } from "@/shared/config/product";
import { priceChangeEffect, type CodigoPlano } from "./rules";
import type { AlteracaoPreco, PlanoAdmin } from "./types";

// Modo de exemplo: preços guardados na memória do servidor, para a landing e o
// admin enxergarem a mesma mudança enquanto o servidor de dev estiver no ar.

// Fica em globalThis: no dev, cada rota pode carregar uma cópia deste módulo.
const shared = globalThis as typeof globalThis & {
  __atlasMockPlans?: {
    planos: Map<CodigoPlano, PlanoAdmin>;
    historico: AlteracaoPreco[];
  };
};
shared.__atlasMockPlans ??= {
  planos: new Map<CodigoPlano, PlanoAdmin>([
    [
      "GESTOR",
      {
        codigo: "GESTOR",
        nome: "Gestor Público",
        precoMensal: PLANS.find((p) => p.role === "gestor")!.monthlyPrice,
        mercadoPagoPlanoId: null,
        atualizadoEm: new Date().toISOString(),
      },
    ],
    [
      "EMPRESA",
      {
        codigo: "EMPRESA",
        nome: "Empresa",
        precoMensal: PLAN.monthlyPrice,
        mercadoPagoPlanoId: null,
        atualizadoEm: new Date().toISOString(),
      },
    ],
  ]),
  historico: [],
};
const { planos, historico } = shared.__atlasMockPlans;

export const mockPlans = {
  list: () => [...planos.values()],
  get: (codigo: CodigoPlano) => planos.get(codigo) ?? null,
  history: (codigo: CodigoPlano) =>
    historico.filter((h) => h.planoCodigo === codigo),
  change(codigo: CodigoPlano, preco: number, autorNome: string) {
    const plano = planos.get(codigo);
    if (!plano) throw new Error("Plano não encontrado.");
    const efeito = priceChangeEffect(plano.precoMensal, preco);
    if (!efeito) throw new Error("O preço novo é igual ao atual.");
    const agora = new Date().toISOString();
    const alteracao: AlteracaoPreco = {
      id: `alt-${historico.length + 1}`,
      planoCodigo: codigo,
      precoAnterior: plano.precoMensal,
      precoNovo: preco,
      tipo: efeito.tipo,
      aplicaAssinantesEm: efeito.aplicaAssinantesEm.toISOString(),
      statusGateway: "NAO_CONFIGURADO",
      autorNome,
      criadoEm: agora,
    };
    historico.unshift(alteracao);
    planos.set(codigo, { ...plano, precoMensal: preco, atualizadoEm: agora });
    return alteracao;
  },
};
