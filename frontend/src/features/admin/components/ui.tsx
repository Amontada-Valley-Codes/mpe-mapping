"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { env } from "@/shared/config/env";
import { STATUS } from "../demo";

export function Pill({ s }: { s: keyof typeof STATUS }) {
  const m = STATUS[s];
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-bold whitespace-nowrap"
      style={{ background: m.bg, color: m.fg }}
    >
      {m.txt}
    </span>
  );
}

export function AdminHeader({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex max-w-[780px] flex-col gap-1.5">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">
        {title}
      </h1>
      {children && <p className="text-[17px] text-[#22394a]">{children}</p>}
    </header>
  );
}

export function Card({
  id,
  title,
  description,
  action,
  children,
  className = "",
}: {
  id: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-7 ${className}`}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-xl font-bold">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-[15px] text-[#3d5466]">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Abas de filtro com contagem, no modelo das telas de Usuários e Assinaturas. */
export function FilterTabs<K extends string>({
  label,
  value,
  onChange,
  tabs,
}: {
  label: string;
  value: K;
  onChange: (k: K) => void;
  tabs: { key: K; label: string; count: number }[];
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(t.key)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[15px] font-bold ${on ? "border-ink bg-ink text-white" : "border-[#c9d5e0] bg-white text-ink hover:border-ink"}`}
          >
            {t.label}
            <span
              className={`font-medium ${on ? "text-[#c9dbe8]" : "text-[#3d5466]"}`}
            >
              ({t.count})
            </span>
          </button>
        );
      })}
    </div>
  );
}

export const th =
  "border-b border-line pr-3 pb-3 text-left text-sm font-semibold whitespace-nowrap text-[#3d5466]";
export const td = "border-b border-[#eef2f6] py-3.5 pr-3 align-middle";

/** Fora do ambiente de teste, a gestão ainda não tem rota no backend. */
export function DemoOnly({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  if (env.USE_MOCK_AUTH) return <>{children}</>;
  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title={title} />
      <div
        role="status"
        className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-6 md:p-8"
      >
        <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-sm font-bold text-[#6b4e00]">
          Ainda não disponível
        </span>
        <p className="max-w-[620px] text-[17px] text-[#22394a]">
          Esta tela depende de rotas de administração que o backend ainda não
          tem. Ela funciona no ambiente de teste, com dados de exemplo.
        </p>
        <Link
          href="/admin/dashboard"
          className="text-[15px] font-bold underline underline-offset-4"
        >
          Voltar para a visão geral
        </Link>
      </div>
    </div>
  );
}

export const wrap = "mx-auto flex w-full max-w-[1200px] flex-col gap-6";
