"use client";
import { usePrices } from "@/features/planos/hooks";
import { valorDoCiclo } from "@/features/assinatura/periodo";
import { CADASTRO_GESTOR } from "@/shared/config/routes";

import Link from "next/link";
import { motion } from "motion/react";
import { Check, Plus, ArrowUpRight } from "lucide-react";

import { PLANS, currency } from "@/shared/config/product";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

const container = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.12,
    },
  },
};

const item = {
  hidden: {
    opacity: 0,
    y: 24,
  },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.7,
      ease: EASE,
    },
  },
};

export function Planos() {
  const prices = usePrices();
  return (
    <section
      id="planos"
      className="relative scroll-mt-24 overflow-hidden bg-gradient-to-b from-white via-[#f4f8fd] to-[#e9f1fa] py-20 text-[#082638] lg:py-28"
    >
      {/* Fundo estático */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:radial-gradient(#b9cfe6_1px,transparent_1px)] [background-size:28px_28px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white via-transparent to-[#e9f1fa]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 size-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(22,119,255,0.10),transparent_65%)]"
      />

      <motion.div
        variants={container}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.15 }}
        className="relative mx-auto w-[calc(100%-40px)] max-w-[1040px] md:w-[calc(100%-80px)]"
      >
        {/* Cabeçalho */}
        <motion.p
          variants={item}
          className="mb-6 text-xs font-semibold tracking-[0.14em] text-[#1677ff]"
        >
          SEU PRÓXIMO PASSO, COM CLAREZA
        </motion.p>

        <motion.h2
          variants={item}
          className="text-[clamp(36px,3.6vw,56px)] leading-[1.1] font-semibold tracking-[-0.045em]"
        >
          Um plano para cada perspectiva.
        </motion.h2>

        <motion.p
          variants={item}
          className="mt-6 text-base leading-8 text-slate-600 md:text-lg"
        >
          Escolha o acesso que acompanha seus objetivos. Gestão pública e
          empresas, conectadas pelo Atlas.
        </motion.p>

        {/* Planos disponíveis */}
        <div className="mt-14 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
          {PLANS.map((plan) => {
            const featured = plan.role === "empresa";

            const roleLabel =
              plan.role === "gestor" ? "Gestor Público" : "Empresa";

            return (
              <motion.div
                key={plan.role}
                variants={item}
                className="h-full"
              >
                <article
                  className={cn(
                    "group relative flex h-full flex-col overflow-hidden rounded-3xl border p-8 md:p-10",
                    "transform-gpu transition-[transform,box-shadow,border-color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    "hover:-translate-y-2 hover:scale-[1.01]",
                    featured
                      ? "border-[#1677ff]/40 bg-[linear-gradient(160deg,#08304a_0%,#0b3d60_100%)] text-white shadow-[0_28px_60px_-24px_rgba(8,38,56,0.7)] hover:shadow-[0_40px_80px_-28px_rgba(22,119,255,0.6)]"
                      : "border-slate-200 bg-white text-[#082638] shadow-[0_8px_24px_-12px_rgba(8,38,56,0.18)] hover:border-[#1677ff]/40 hover:shadow-[0_32px_64px_-28px_rgba(22,119,255,0.4)]",
                    "motion-reduce:transform-none motion-reduce:transition-none",
                  )}
                >
                  {/* Brilho do plano em destaque */}
                  {featured && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-24 -right-24 size-[320px] rounded-full bg-[radial-gradient(circle,rgba(86,158,255,0.35),transparent_65%)]"
                    />
                  )}

                  <div className="relative flex flex-1 flex-col">
                    {/* Nome e descrição */}
                    <h3 className="text-2xl font-semibold tracking-tight">
                      {plan.label}
                    </h3>

                    <p
                      className={cn(
                        "mt-3 text-[15px] leading-7",
                        featured ? "text-[#b0c4d3]" : "text-slate-600",
                      )}
                    >
                      {plan.description}
                    </p>

                    {/* Preço */}
                    <div className="mt-8 flex items-baseline gap-1">
                      <span className="text-4xl font-semibold tracking-tight">
                        {currency(prices[plan.role])}
                      </span>

                      <span
                        className={cn(
                          "text-sm",
                          featured ? "text-[#9bb6c8]" : "text-slate-500",
                        )}
                      >
                        / mês
                      </span>
                    </div>
                    <p
                      className={cn(
                        "mt-2 text-[15px]",
                        featured ? "text-[#b0c4d3]" : "text-slate-600",
                      )}
                    >
                      ou{" "}
                      <strong
                        className={cn(
                          "font-semibold tabular-nums",
                          featured ? "text-white" : "text-[#082638]",
                        )}
                      >
                        {currency(valorDoCiclo(prices[plan.role], "ANUAL"))} por ano
                      </strong>{" "}
                      · 2 meses grátis
                    </p>

                    <div
                      className={cn(
                        "my-8 h-px w-full",
                        featured ? "bg-white/15" : "bg-slate-200",
                      )}
                    />

                    {/* Benefícios */}
                    <ul className="mb-10 space-y-4">
                      {plan.benefits.map((benefit) => (
                        <li
                          key={benefit}
                          className={cn(
                            "flex items-start gap-3 text-[15px] leading-6",
                            featured ? "text-[#d3e1ec]" : "text-slate-700",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
                              featured
                                ? "bg-[#0b6bf0] text-white"
                                : "bg-[#1677ff]/10 text-[#1677ff]",
                            )}
                          >
                            <Check size={13} strokeWidth={2.5} />
                          </span>

                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Cadastro (ancorado no fundo do card) */}
                    <Button
                      nativeButton={false}
                      render={
                        <Link href={
                          plan.role === "gestor"
                            ? CADASTRO_GESTOR
                            : "/cadastro?perfil=empresa"
                        } />
                      }
                      className={cn(
                        "group/btn mt-auto h-12 w-full rounded-full text-sm font-medium transition-[transform,background-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5",
                        featured
                          ? "bg-white text-[#082638] hover:bg-[#e9f1fa] hover:shadow-[0_12px_28px_-8px_rgba(255,255,255,0.35)]"
                          : "bg-[#0b6bf0] text-white hover:bg-[#0858c8] hover:shadow-[0_12px_28px_-8px_rgba(22,119,255,0.75)]",
                      )}
                    >
                      Cadastrar {roleLabel}

                      <ArrowUpRight
                        size={16}
                        className="ml-2 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5"
                      />
                    </Button>
                  </div>
                </article>
              </motion.div>
            );
          })}
        </div>

        {/* Conta grátis: o painel de um município, o do cadastro */}
        <motion.div
          variants={item}
          className="mt-6 flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-[0_8px_24px_-12px_rgba(8,38,56,0.12)] sm:flex-row sm:items-center sm:justify-between md:px-10"
        >
          <div>
            <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
              Conta grátis
              <span className="rounded-full bg-success-tint px-2.5 py-0.5 text-sm font-semibold text-success">
                Grátis
              </span>
            </h3>
            <p className="mt-1.5 text-[15px] leading-6 text-slate-600">
              O painel do seu município: valor por porte, quanto fica na
              cidade e em que a prefeitura gasta. Cadastro em menos de 1 minuto.
            </p>
          </div>
          <Link
            href="/cadastro/gratis"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-6 text-sm font-medium text-[#082638] transition-colors hover:border-[#082638]"
          >
            Criar conta grátis
            <ArrowUpRight size={16} aria-hidden />
          </Link>
        </motion.div>

        <motion.p
          variants={item}
          className="mt-6 text-center text-sm text-slate-600"
        >
          A plataforma está em validação: os cadastros e pagamentos desta fase
          são demonstrativos, sem cobrança.
        </motion.p>
      </motion.div>
    </section>
  );
}

/* =========================================
   PERGUNTAS FREQUENTES
========================================= */

const FAQ = [
  {
    p: "Preciso pagar para ver os dados do meu município?",
    r: "Não. A consulta por município é gratuita e não pede cadastro. A assinatura libera as análises completas e, para empresas, as oportunidades de licitação.",
  },
  {
    p: "De onde vêm os dados?",
    r: "De fontes públicas oficiais: o TCE-CE, com as despesas pagas dos municípios, e o PNCP, o Portal Nacional de Contratações Públicas. O Atlas organiza esses dados e os transforma em gráficos e indicadores.",
  },
  {
    p: "O que é ME e EPP?",
    r: "ME é microempresa: fatura até R$ 360 mil por ano. EPP é empresa de pequeno porte: fatura até R$ 4,8 milhões por ano. No Atlas, as duas aparecem sempre separadas.",
  },
  {
    p: "Como a minha empresa é validada?",
    r: "No próprio cadastro. Você envia os documentos e a validação é automática. Só quando um documento está ilegível a nossa equipe confere e avisa você.",
  },
  {
    p: "Qual a diferença entre o plano Empresa e o Gestor Público?",
    r: "O plano Empresa ajuda a encontrar e acompanhar licitações. O plano Gestor Público mostra as análises das compras do município, para apoiar decisões.",
  },
];

export function Duvidas() {
  return (
    <section
      id="duvidas"
      aria-labelledby="t-duvidas"
      className="scroll-mt-20 bg-[#f3f6f9] py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto flex w-[min(860px,calc(100%-40px))] flex-col gap-7">
        <h2
          id="t-duvidas"
          className="text-[clamp(30px,3.2vw,44px)] leading-[1.1] font-extrabold tracking-[-0.025em]"
        >
          Perguntas frequentes
        </h2>

        <div className="flex flex-col gap-2.5">
          {FAQ.map((f) => (
            <details
              key={f.p}
              className="group rounded-xl border border-line bg-white"
            >
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-5 py-3 text-lg font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#91b9e7] sm:px-6 [&::-webkit-details-marker]:hidden">
                {f.p}

                <Plus
                  size={22}
                  strokeWidth={2.2}
                  aria-hidden="true"
                  className="flex-none transition-transform duration-200 group-open:rotate-45"
                />
              </summary>

              <p className="px-5 pb-5 text-[17px] leading-relaxed text-ink-2 sm:px-6 sm:pb-6">
                {f.r}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* =========================================
   CHAMADA FINAL
========================================= */

export function Fechamento() {
  return (
    <section
      aria-labelledby="t-fim"
      className="bg-ink py-14 text-white sm:py-20"
    >
      <div className="ds-wrap flex flex-wrap items-center justify-between gap-7">
        <div className="max-w-[640px]">
          <h2
            id="t-fim"
            className="text-[clamp(30px,3.4vw,46px)] leading-[1.1] font-extrabold tracking-[-0.025em]"
          >
            Comece pelo seu município.
          </h2>

          <p className="mt-3 text-lg text-on-dark">
            Leva menos de um minuto e não precisa de cadastro.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/#busca"
            className="inline-flex min-h-14 items-center rounded-xl bg-white px-6 text-[17px] font-extrabold text-ink hover:bg-[#eef4fb]"
          >
            Buscar meu município
          </Link>

          <Link
            href="/cadastro"
            className="inline-flex min-h-14 items-center rounded-xl border-[1.5px] border-[#54708b] px-6 text-[17px] font-bold text-white hover:border-white"
          >
            Criar conta
          </Link>
        </div>
      </div>
    </section>
  );
}
