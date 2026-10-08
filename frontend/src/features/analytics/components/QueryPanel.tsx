"use client";
import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { Feedback, PageSkeleton } from "@/shared/components/Feedback";
export function QueryPanel<T>({
  query,
  children,
}: {
  query: UseQueryResult<T, Error>;
  children: (data: T) => ReactNode;
}) {
  if (query.isPending) return <PageSkeleton />;
  if (query.isError)
    return (
      <Feedback
        error
        title="Não foi possível carregar esta análise"
        description={query.error.message}
        retry={() => void query.refetch()}
      />
    );
  return children(query.data);
}
