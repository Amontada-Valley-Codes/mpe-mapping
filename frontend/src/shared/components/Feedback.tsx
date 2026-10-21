"use client";
import { SearchX, TriangleAlert } from "lucide-react";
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
      className="flex min-h-56 flex-col items-center justify-center rounded-2xl bg-canvas px-5 py-10 text-center"
    >
      <span
        className={`flex size-11 items-center justify-center rounded-full ${error ? "bg-amber-tint text-[#a86a00]" : "bg-white text-muted-foreground"}`}
      >
        <Icon size={22} aria-hidden />
      </span>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-1.5 max-w-md text-[15px] text-muted-foreground">
        {description}
      </p>
      {retry && (
        <button
          type="button"
          className="ds-btn ds-btn-outline mt-5"
          onClick={retry}
        >
          {error ? "Tentar novamente" : "Limpar filtros"}
        </button>
      )}
    </div>
  );
}
export function PageSkeleton() {
  return (
    <div className="grid gap-4" role="status" aria-label="Carregando conteúdo">
      <div className="h-7 w-60 animate-pulse rounded-lg bg-line" />
      <div className="h-4 w-80 max-w-full animate-pulse rounded bg-canvas" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-2xl bg-canvas" />
      ))}
    </div>
  );
}
