"use client";
import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { env } from "@/shared/config/env";
import { useDemoStore } from "@/features/empresa/store";
import {
  getOpportunities,
  getSavedOpportunities,
  importSavedOpportunities,
  setOpportunitySaved,
} from "./api";
export function useOpportunities() {
  return useQuery({
    queryKey: ["opportunities"],
    queryFn: getOpportunities,
    // O serviço de dados atualiza o PNCP uma vez por dia.
    staleTime: 10 * 60_000,
  });
}
export function useSaved() {
  const local = useDemoStore((s) => s.saved);
  const toggle = useDemoStore((s) => s.toggleSaved);
  const clearLocal = useDemoStore((s) => s.clearSaved);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["saved-opportunities"],
    queryFn: getSavedOpportunities,
    enabled: !env.USE_MOCK_AUTH,
  });
  // Fora do modo de exemplo, o que estava salvo no navegador vai uma vez para
  // o servidor e sai do navegador.
  const imported = useRef(false);
  useEffect(() => {
    if (env.USE_MOCK_AUTH || imported.current || !local.length) return;
    imported.current = true;
    importSavedOpportunities(local)
      .then((ids) => {
        clearLocal();
        client.setQueryData(["saved-opportunities"], ids);
      })
      .catch(() => {
        imported.current = false;
      });
  }, [local, clearLocal, client]);
  const saved = env.USE_MOCK_AUTH ? local : (query.data ?? []);
  const mutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) =>
      setOpportunitySaved(id, next),
    onSuccess: (_, variables) => {
      if (env.USE_MOCK_AUTH) toggle(variables.id);
      else void client.invalidateQueries({ queryKey: ["saved-opportunities"] });
      toast.success(
        variables.next
          ? "Oportunidade adicionada ao acompanhamento."
          : "Oportunidade removida do acompanhamento.",
      );
    },
    onError: () => toast.error("Não foi possível atualizar o acompanhamento."),
  });
  // Várias de uma vez (ex.: todas as encerradas), com um aviso só no fim.
  const limpeza = useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) await setOpportunitySaved(id, false);
    },
    onSuccess: (_, ids) => {
      if (env.USE_MOCK_AUTH) ids.forEach(toggle);
      else void client.invalidateQueries({ queryKey: ["saved-opportunities"] });
      toast.success(
        ids.length === 1
          ? "Oportunidade removida do acompanhamento."
          : `${ids.length} oportunidades removidas do acompanhamento.`,
      );
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: ["saved-opportunities"] });
      toast.error("Não foi possível remover todas. Confira a lista e tente de novo.");
    },
  });
  return {
    saved,
    pending: mutation.isPending || limpeza.isPending,
    toggle: (id: string) => mutation.mutate({ id, next: !saved.includes(id) }),
    removerVarias: (ids: string[]) => {
      const alvo = ids.filter((id) => saved.includes(id));
      if (alvo.length) limpeza.mutate(alvo);
    },
  };
}
