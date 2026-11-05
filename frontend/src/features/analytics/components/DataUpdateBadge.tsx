"use client";
import { useQuery } from "@tanstack/react-query";
import { getDataUpdate } from "../api/public";
import { monthLabel } from "../atualizacao";

/** Selo "Dados até ago/2026": a última competência carregada na base. */
export function DataUpdateBadge({ className = "" }: { className?: string }) {
  const q = useQuery({
    queryKey: ["atlas-public", "update"],
    queryFn: () => getDataUpdate(),
    staleTime: 3_600_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const ate = q.data?.ok ? q.data.data : null;
  if (!ate) return null;
  return (
    <span
      className={`inline-flex min-h-[26px] items-center gap-1.5 self-start rounded-full border border-line bg-white px-2.5 text-[13px] font-semibold text-[#33485a] ${className}`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-brand" />
      Dados até {monthLabel(ate)}
    </span>
  );
}
