"use client";
import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PLAN, PLANS } from "@/shared/config/product";
import { buildAdminDemo, type Assinatura, type Empresa } from "./demo";

type Decisao = { status: "validado" | "pendencia"; msg?: string; em: string };

type AdminState = {
  /** Decisões tomadas em Revisões, por empresa. */
  decisoes: Record<string, Decisao>;
  /** Usuários desativados. */
  inativos: Record<string, boolean>;
  decidir: (id: string, d: Decisao) => void;
  alternarUsuario: (id: string) => void;
  limpar: () => void;
};

// No ambiente de teste, as ações do administrador ficam só neste navegador.
export const useAdminStore = create<AdminState>()(
  persist(
    (set) => ({
      decisoes: {},
      inativos: {},
      decidir: (id, d) =>
        set((s) => ({ decisoes: { ...s.decisoes, [id]: d } })),
      alternarUsuario: (id) =>
        set((s) => ({ inativos: { ...s.inativos, [id]: !s.inativos[id] } })),
      limpar: () => set({ decisoes: {}, inativos: {} }),
    }),
    { name: "atlas-admin-demo" },
  ),
);

const precoGestor = PLANS.find((p) => p.role === "gestor")!.monthlyPrice;

export type Cobranca = {
  id: string;
  cliente: string;
  plano: "empresa" | "gestor";
  valor: number;
  forma: string;
  prox: string;
  situacao: Exclude<Assinatura, "semplano">;
};

/** Dados de exemplo já com as decisões e ativações feitas pelo administrador. */
export function useAdminData() {
  const decisoes = useAdminStore((s) => s.decisoes);
  const inativos = useAdminStore((s) => s.inativos);

  return useMemo(() => {
    const demo = buildAdminDemo();
    const today = demo.today;
    const empresas: Empresa[] = demo.empresas.map((e) => {
      const d = decisoes[e.id];
      if (!d || e.cadastro !== "revisao") return e;
      return d.status === "validado"
        ? { ...e, cadastro: "validado" }
        : { ...e, cadastro: "pendencia", pendenteDesde: new Date(d.em) };
    });
    const byId = Object.fromEntries(empresas.map((e) => [e.id, e]));
    const revisoes = demo.revisoes.map((r) => ({
      ...r,
      empresa: byId[r.id],
      decisao: decisoes[r.id],
    }));
    const fila = revisoes.filter((r) => !r.decisao);
    const usuarios = demo.usuarios.map((u) => ({
      ...u,
      ativo: !inativos[u.id],
    }));

    const proxima = (desde: Date) => {
      const d = new Date(
        today.getFullYear(),
        today.getMonth(),
        desde.getDate(),
      );
      if (d <= today) d.setMonth(d.getMonth() + 1);
      return d.toLocaleDateString("pt-BR");
    };
    const prox = (situacao: Cobranca["situacao"], desde: Date) =>
      situacao === "ativa"
        ? proxima(desde)
        : situacao === "pix"
          ? `Pix gerado em ${new Date(today.getTime() - 86_400_000).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}`
          : situacao === "recusado"
            ? `Tentativa em ${today.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}`
            : "Encerrada";

    const cobrancas: Cobranca[] = [
      ...empresas
        .filter((e) => e.assinatura !== "semplano")
        .map((e) => ({
          id: e.id,
          cliente: e.nome,
          plano: "empresa" as const,
          valor: PLAN.monthlyPrice,
          forma: e.forma ?? "Cartão",
          situacao: e.assinatura as Cobranca["situacao"],
          prox: prox(e.assinatura as Cobranca["situacao"], e.desde),
        })),
      ...usuarios
        .filter(
          (u) =>
            u.perfil === "gestor" &&
            u.assinatura &&
            u.assinatura !== "semplano",
        )
        .map((u) => ({
          id: u.id,
          cliente: u.org,
          plano: "gestor" as const,
          valor: precoGestor,
          forma: u.forma ?? "Cartão",
          situacao: u.assinatura as Cobranca["situacao"],
          prox: prox(u.assinatura as Cobranca["situacao"], u.desde),
        })),
    ];
    const ativas = cobrancas.filter((c) => c.situacao === "ativa");
    const receita = ativas.reduce((s, c) => s + c.valor, 0);

    return {
      today,
      empresas,
      revisoes,
      fila,
      usuarios,
      cobrancas,
      ativas,
      receita,
      precoGestor,
      precoEmpresa: PLAN.monthlyPrice,
    };
  }, [decisoes, inativos]);
}
