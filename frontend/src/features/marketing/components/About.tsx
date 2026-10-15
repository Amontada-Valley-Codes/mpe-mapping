"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  CalendarClock,
  Check,
  ChevronDown,
  FileSearch,
  Layers,
} from "lucide-react";

import { cn } from "@/shared/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1 } },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
};

const highlights = [
  {
    id: "editais",
    icon: FileSearch,
    title: "Editais organizados",
    subtitle: "Tudo em um só lugar",
    text: "Chega de caçar oportunidades em vários portais. O Atlas reúne e organiza as contratações para você encontrar o que combina com a sua atuação.",
    bullets: [
      "Busca e filtros por segmento e localidade",
      "Informação padronizada e fácil de ler",
    ],
  },
  {
    id: "prazos",
    icon: CalendarClock,
    title: "Prazos no radar",
    subtitle: "Nada passa despercebido",
    text: "Acompanhe as datas que importam e organize os próximos passos de cada oportunidade antes que o prazo termine.",
    bullets: [
      "Oportunidades salvas para acompanhar",
      "Visão clara do que está aberto e do que está perto de fechar",
    ],
  },
  {
    id: "dados",
    icon: Layers,
    title: "Dados em contexto",
    subtitle: "Números que fazem sentido",
    text: "Indicadores e informações públicas apresentados de forma conectada, para apoiar decisões de empresas e da gestão pública.",
    bullets: [
      "Comparação de indicadores entre territórios",
      "Visão integrada do cenário das contratações",
    ],
  },
];

const flow = ["Editais", "Organização", "Decisão"];

export function About() {
  // Nenhum item abre sozinho: só abre quando o usuário clica
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section
      id="sobre"
      className="relative scroll-mt-24 overflow-hidden bg-gradient-to-b from-white via-[#f4f8fd] to-[#e9f1fa] py-14 text-[#082638] lg:py-16"
    >
      {/* Fundo estático */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.55] [background-image:radial-gradient(#b9cfe6_1px,transparent_1px)] [background-size:28px_28px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white via-transparent to-[#e9f1fa]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-40 size-[520px] rounded-full bg-[radial-gradient(circle,rgba(22,119,255,0.10),transparent_65%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -bottom-32 size-[560px] rounded-full bg-[radial-gradient(circle,rgba(22,119,255,0.10),transparent_65%)]"
      />

      <motion.div
        variants={container}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.2 }}
        className="relative mx-auto grid w-[calc(100%-40px)] max-w-[1240px] items-center gap-14 md:w-[calc(100%-80px)] lg:grid-cols-[1fr_1.05fr] lg:gap-20"
      >
        {/* Coluna esquerda: título, texto e mini fluxo */}
        <div>
          <motion.p
            variants={item}
            className="mb-8 inline-flex items-center gap-2.5  px-4 py-1.5 text-xs font-semibold tracking-[0.14em] text-[#1677ff]"
          >
           
          
          </motion.p>

          <motion.h2
            variants={item}
            className="text-[clamp(40px,4.2vw,64px)] leading-[1.1] font-semibold tracking-[-0.045em]"
          >
            Informação existe.
            <br />
            O que faltava era{" "}
            <span className="bg-gradient-to-r from-[#1677ff] to-[#569eff] bg-clip-text text-transparent">
              conexão.
            </span>
          </motion.h2>

          <motion.p
            variants={item}
            className="mt-7 max-w-[540px] text-lg leading-[1.85] text-slate-600"
          >
            Entre editais, prazos e milhares de dados, encontrar um caminho
            pode ser difícil. O Atlas aproxima empresas e contratações públicas
            com informação organizada e fácil de entender.
          </motion.p>

          {/* Mini fluxo visual */}
          <motion.div
            variants={item}
            className="mt-10 max-w-[540px] rounded-3xl border border-slate-200/80 bg-white/70 p-5 shadow-[0_8px_24px_-16px_rgba(8,38,56,0.25)]"
          >
            <p className="mb-4 font-mono text-[10px] tracking-wider text-[#3c768e]">
              DO DADO À DECISÃO
            </p>
            <div className="flex items-center">
              {flow.map((step, i) => (
                <div key={step} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center gap-2">
                    <span
                      className={cn(
                        "flex size-10 items-center justify-center rounded-full text-sm font-semibold",
                        i === flow.length - 1
                          ? "bg-[#1677ff] text-white shadow-[0_8px_20px_-6px_rgba(22,119,255,0.7)]"
                          : "bg-[#1677ff]/10 text-[#1677ff]",
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="text-xs font-medium text-slate-600">
                      {step}
                    </span>
                  </div>
                  {i < flow.length - 1 && (
                    <span className="mx-3 mb-6 flex h-px flex-1 items-center bg-gradient-to-r from-[#1677ff]/40 to-[#1677ff]/10" />
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Coluna direita: acordeão */}
        <div className="flex flex-col gap-4">
          {highlights.map(
            ({ id, icon: Icon, title, subtitle, text, bullets }) => {
              const open = openId === id;
              return (
                // Wrapper externo: só a animação de entrada
                <motion.div key={id} variants={item}>
                  {/* Div interno: hover, borda, brilho e scale */}
                  <div
                    className={cn(
                      "group rounded-2xl border bg-white transition-[transform,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      open
                        ? "scale-[1.02] border-[#1677ff]/60 shadow-[0_0_0_4px_rgba(22,119,255,0.08),0_20px_40px_-18px_rgba(22,119,255,0.45)]"
                        : "border-slate-200 shadow-[0_2px_8px_-2px_rgba(8,38,56,0.10)] hover:scale-[1.02] hover:border-[#1677ff]/30 hover:shadow-[0_16px_32px_-14px_rgba(8,38,56,0.28)]",
                    )}
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={`about-${id}`}
                      onClick={() => setOpenId(open ? null : id)}
                      className="flex w-full items-center gap-4 rounded-2xl p-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#1677ff]/50 md:p-6"
                    >
                      <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1677ff] to-[#569eff] text-white shadow-[0_8px_16px_-8px_rgba(22,119,255,0.7)]">
                        <Icon size={26} strokeWidth={1.7} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-xl font-semibold tracking-tight">
                          {title}
                        </span>
                        <span className="mt-1 block text-sm text-slate-500">
                          {subtitle}
                        </span>
                      </span>

                      <ChevronDown
                        size={20}
                        className={cn(
                          "shrink-0 text-slate-400 transition-[transform,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                          open
                            ? "rotate-180 text-[#1677ff]"
                            : "group-hover:text-[#1677ff]",
                        )}
                      />
                    </button>

                    {/* Painel: a altura anima de 0fr para 1fr e os cards de baixo descem junto */}
                    <div
                      id={`about-${id}`}
                      aria-hidden={!open}
                      className={cn(
                        "grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                      )}
                    >
                      <div className="overflow-hidden">
                        <div
                          className={cn(
                            "px-5 pb-6 transition-[opacity,transform] ease-out md:px-6",
                            open
                              ? "translate-y-0 opacity-100 delay-100 duration-500"
                              : "-translate-y-1 opacity-0 duration-200",
                          )}
                        >
                          <p className="text-[15px] leading-7 text-slate-600">
                            {text}
                          </p>

                          <p className="mt-6 text-base font-semibold tracking-tight">
                            O que você encontra
                          </p>
                          <ul className="mt-3 space-y-2.5">
                            {bullets.map((bullet) => (
                              <li
                                key={bullet}
                                className="flex items-start gap-3 text-sm text-slate-600"
                              >
                                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-[#1677ff]/40 text-[#1677ff]">
                                  <Check size={12} strokeWidth={2.5} />
                                </span>
                                {bullet}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            },
          )}

          <motion.p
            variants={item}
            className="mt-2 inline-flex items-center gap-2 pl-2 text-sm font-medium text-[#082638]"
          >
           
            
          </motion.p>
        </div>
      </motion.div>
    </section>
  );
}