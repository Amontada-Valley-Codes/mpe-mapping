"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { env } from "@/shared/config/env";
import { useDemoStore } from "@/features/empresa/store";
import {
  getOpportunities,
  getSavedOpportunities,
  setOpportunitySaved,
} from "./api";
export function useOpportunities() {
  return useQuery({ queryKey: ["opportunities"], queryFn: getOpportunities });
}
export function useSaved() {
  const local = useDemoStore((s) => s.saved);
  const toggle = useDemoStore((s) => s.toggleSaved);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["saved-opportunities"],
    queryFn: getSavedOpportunities,
    enabled: !env.USE_MOCK_AUTH,
  });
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
  return {
    saved,
    pending: mutation.isPending,
    toggle: (id: string) => mutation.mutate({ id, next: !saved.includes(id) }),
  };
}
