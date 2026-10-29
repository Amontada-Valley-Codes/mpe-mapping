"use client";
import { useQuery } from "@tanstack/react-query";
import { PLAN, PLANS } from "@/shared/config/product";
import type { PlanoPublico } from "./rules";

const fallback = {
  gestor: PLANS.find((p) => p.role === "gestor")!.monthlyPrice,
  empresa: PLAN.monthlyPrice,
};

async function fetchPlans(): Promise<PlanoPublico[]> {
  const res = await fetch("/api/planos");
  if (!res.ok) throw new Error("Preços indisponíveis.");
  return ((await res.json()) as { data: PlanoPublico[] }).data;
}

/**
 * Preço mensal de cada plano, vindo da API. Enquanto carrega (ou se falhar),
 * usa os preços de product.ts.
 */
export function usePrices() {
  const query = useQuery({
    queryKey: ["public-plans"],
    queryFn: fetchPlans,
    staleTime: 60_000,
  });
  const find = (codigo: "GESTOR" | "EMPRESA") =>
    query.data?.find((p) => p.codigo === codigo)?.precoMensal;
  return {
    gestor: find("GESTOR") ?? fallback.gestor,
    empresa: find("EMPRESA") ?? fallback.empresa,
  };
}
