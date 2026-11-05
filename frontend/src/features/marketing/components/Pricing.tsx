"use client";
import { usePrices } from "@/features/planos/hooks";
import { CADASTRO_GESTOR } from "@/shared/config/routes";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, Check } from "lucide-react";

import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";
import { PLANS, currency } from "@/shared/config/product";

const EASE = [0.22, 1, 0.36, 1] as const;

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12 } },
};

const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
};

export function Pricing() {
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
        {/* Cabeçalho centralizado */}
        <div className="mx-auto flex max-w-[640px] flex-col items-center text-center">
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
            Um plano para cada{" "}
            <span className="bg-gradient-to-r from-[#1677ff] to-[#569eff] bg-clip-text text-transparent">
              perspectiva.
            </span>
          </motion.h2>

          <motion.p
            variants={item}
            className="mt-6 text-base leading-8 text-slate-600 md:text-lg"
          >
            Escolha o acesso que acompanha seus objetivos. Gestão pública e
            empresas, conectadas pelo Atlas.
          </motion.p>
        </div>

        {/* Planos */}
        <div className="mt-14 grid items-stretch gap-6 md:grid-cols-2">
          {PLANS.map((plan) => {
            const featured = plan.role === "empresa";
            const roleLabel =
              plan.role === "gestor" ? "Gestor Público" : "Empresa";

            return (
              // Wrapper externo: só a entrada
              <motion.div key={plan.role} variants={item} className="h-full">
                {/* Div interno: hover */}
                <article
                  className={cn(
                    "group relative flex h-full flex-col overflow-hidden rounded-3xl border p-8 transition-[transform,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2 md:p-10",
                    featured
                      ? "border-[#1677ff]/40 bg-[linear-gradient(160deg,#08304a_0%,#0b3d60_100%)] text-white shadow-[0_28px_60px_-24px_rgba(8,38,56,0.7)] hover:shadow-[0_40px_80px_-28px_rgba(22,119,255,0.6)]"
                      : "border-slate-200 bg-white text-[#082638] shadow-[0_8px_24px_-12px_rgba(8,38,56,0.18)] hover:border-[#1677ff]/40 hover:shadow-[0_32px_64px_-28px_rgba(22,119,255,0.4)]",
                  )}
                >
                  {/* Brilho interno do card em destaque */}
                  {featured && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-24 -right-24 size-[320px] rounded-full bg-[radial-gradient(circle,rgba(86,158,255,0.35),transparent_65%)]"
                    />
                  )}

                  <div className="relative flex flex-1 flex-col">
                    <h3 className="text-2xl font-semibold tracking-tight md:text-[28px]">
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

                    <div className="mt-8 flex items-baseline gap-2">
                      <strong className="text-5xl font-semibold tracking-[-0.04em]">
                        {currency(prices[plan.role])}
                      </strong>
                      <span
                        className={cn(
                          "text-sm",
                          featured ? "text-[#9bb6c8]" : "text-slate-500",
                        )}
                      >
                        / mês
                      </span>
                    </div>

                    <div
                      className={cn(
                        "my-8 h-px w-full",
                        featured ? "bg-white/15" : "bg-slate-200",
                      )}
                    />

                    <ul className="flex-1 space-y-3.5">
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
                            <Check size={12} strokeWidth={2.5} />
                          </span>
                          {benefit}
                        </li>
                      ))}
                    </ul>

                    <Button
                      nativeButton={false}
                      render={<Link href={
                          plan.role === "gestor"
                            ? CADASTRO_GESTOR
                            : "/cadastro?perfil=empresa"
                        } />}
                      className={cn(
                        "group/btn mt-10 h-12 w-full rounded-full text-sm font-medium transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5",
                        featured
                          ? "bg-white text-[#082638] hover:bg-[#e9f1fa] hover:shadow-[0_12px_28px_-8px_rgba(255,255,255,0.35)]"
                          : "bg-[#0b6bf0] text-white hover:bg-[#0858c8] hover:shadow-[0_12px_28px_-8px_rgba(22,119,255,0.75)]",
                      )}
                    >
                      Cadastrar {roleLabel}
                      <ArrowUpRight className="size-[17px] transition-transform duration-300 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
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
            <h3 className="text-lg font-semibold">
              Conta grátis{" "}
              <span className="ml-1 rounded-full bg-success-tint px-2.5 py-0.5 align-middle text-sm font-semibold text-success">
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