"use client";
import { SearchX, TriangleAlert, ArrowRight } from "lucide-react";
import { Button } from "@/shared/ui/button";
export function Feedback({
  error,
  title,
  description,
  retry,
}: {
  error?: boolean;
  title: string;
  description: string;
  retry?: () => void;
}) {
  const Icon = error ? TriangleAlert : SearchX;
  return (
    <div
      role={error ? "alert" : "status"}
      className="panel flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center"
    >
      <Icon className={error ? "text-amber-600" : "text-slate-300"} size={30} />
      <h2 className="mt-5 text-base font-medium">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
        {description}
      </p>
      {retry && (
        <Button className="mt-5" variant="outline" onClick={retry}>
          {error ? "Tentar novamente" : "Limpar filtros"}
          <ArrowRight size={14} />
        </Button>
      )}
    </div>
  );
}
export function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Carregando conteúdo">
      <div className="h-8 w-60 animate-pulse rounded bg-slate-200" />
      <div className="h-4 w-80 max-w-full animate-pulse bg-slate-100" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-28 animate-pulse rounded border bg-white" />
      ))}
    </div>
  );
}
