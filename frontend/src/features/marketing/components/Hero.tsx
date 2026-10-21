"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, MoveDown, ScanLine } from "lucide-react";

import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";
import { perspectives } from "../data/perspectives";

const EASE = [0.22, 1, 0.36, 1] as const;

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.1 } },
};

const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } },
};

export function Hero() {
  const [index, setIndex] = useState(0);
  const current = perspectives[index];

  return (
    <section className="relative flex min-h-dvh flex-col overflow-hidden bg-[linear-gradient(115deg,#062637_0%,#08304a_45%,#0b3d60_100%)] pt-28 text-white lg:pt-30">
      {/* Fundo limpo: grade de pontos + brilhos estáticos */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#7fb2dc_1px,transparent_1px)] [background-size:28px_28px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-1/4 size-[560px] rounded-full bg-[radial-gradient(circle,rgba(22,119,255,0.20),transparent_65%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 -right-20 size-[760px] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(46,134,255,0.28),transparent_65%)]"
      />

      <div className="relative z-10 mx-auto grid w-[calc(100%-40px)] max-w-[1360px] flex-1 items-center gap-14 py-10 md:w-[calc(100%-56px)] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16 lg:py-16 xl:w-[calc(100%-96px)]">
        {/* Coluna de texto */}
        <motion.div variants={container} initial="hidden" animate="show">
          <motion.p
            variants={item}
            className="text-[11px] font-semibold tracking-[.13em] text-blue-300"
          >
            INTELIGÊNCIA EM CONTRATAÇÕES PÚBLICAS
          </motion.p>

          <motion.h1
            variants={item}
            className="mt-8 text-[clamp(44px,4.8vw,76px)] leading-[1.04] font-medium tracking-[-.06em]"
          >
            Entre dados
            <br />e decisões,
            <br />
            <span className="bg-gradient-to-r from-[#7db4ff] via-[#9cc8ff] to-[#569eff] bg-clip-text text-transparent">
              novos caminhos.
            </span>
          </motion.h1>

          <motion.p
            variants={item}
            className="mt-8 max-w-[470px] text-base leading-8 text-[#b0c4d3] md:text-lg"
          >
            Oportunidades para sua empresa. Perspectivas para a gestão pública.
            Encontre o que importa em um mercado de possibilidades.
          </motion.p>

          <motion.div variants={item} className="mt-9 flex flex-wrap gap-3">
            <Button
              nativeButton={false}
              render={<Link href="/poder-publico" />}
              className="group h-12 rounded-full bg-[#1677ff] px-6 text-sm font-medium text-white transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:bg-[#0868e9] hover:shadow-[0_12px_32px_-8px_rgba(22,119,255,0.8)]"
            >
              Explorar dados públicos
              <ArrowUpRight className="size-[17px] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Button>

            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/#sobre" />}
              className="h-12 rounded-full border-white/20 bg-white/5 px-6 text-sm font-medium text-white transition-[transform,background-color,border-color] duration-300 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/10 hover:text-white"
            >
              Como funciona
            </Button>
          </motion.div>
        </motion.div>

        {/* Coluna da direita: foto emoldurada + card flutuante */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.3, ease: EASE }}
          className="relative mx-auto w-full max-w-[560px] lg:mr-0 lg:ml-auto lg:mb-10"
        >
          {/* Foto */}
          <div className="relative h-[380px] overflow-hidden rounded-[32px] border border-white/10 shadow-[0_32px_64px_-24px_rgba(0,0,0,0.6)] sm:h-[460px] lg:h-[clamp(440px,64dvh,620px)]">
            <Image
              src="/images/atlas-generated/empreendedora.webp"
              alt="Empreendedora olhando para novas possibilidades"
              fill
              priority
              sizes="(max-width:1024px) 100vw, 560px"
              className="object-cover object-[68%_20%]"
            />
            {/* Tom azul para casar com a paleta */}
            <div className="absolute inset-0 bg-[#0b3d60]/25" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#062637]/80 via-transparent to-transparent" />
            <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#062637]/60 to-transparent" />

            <p className="absolute top-6 left-6 max-w-[240px] border-l border-blue-300/50 pl-4 text-sm leading-6 text-[#d3e6f5]">
              Uma visão organizada do mercado.
              <br />
              Um ponto de partida para ir mais longe.
            </p>
          </div>

          {/* Card flutuante, sobre o canto inferior esquerdo */}
          <div className="relative z-10 mx-4 -mt-24 lg:absolute lg:-bottom-10 lg:-left-20 lg:mx-0 lg:mt-0 lg:w-[400px]">
            <p className="mb-2 font-mono text-[10px] tracking-wider text-blue-200 lg:hidden">
              01 / NOVAS PERSPECTIVAS PARA DECIDIR
            </p>

            <div className="rounded-3xl border border-white/10 bg-[#082a3f] p-5 text-white shadow-[0_28px_60px_-20px_rgba(0,0,0,0.75)] ring-1 ring-[#569eff]/25 transition-colors duration-300 hover:border-[#1677ff]/40">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 font-mono text-[9px] tracking-wide text-[#7fb2dc]">
                <span className="inline-flex items-center gap-2">
                  <ScanLine size={14} /> ATLAS · INTELIGÊNCIA
                </span>
                <span>EXPLORE A BASE</span>
              </div>

              {/* Abas */}
              <div
                role="tablist"
                aria-label="Perspectivas do Atlas"
                className="mt-4 flex flex-wrap gap-1 rounded-full bg-black/25 p-1"
              >
                {perspectives.map((perspective, i) => {
                  const selected = index === i;
                  return (
                    <button
                      key={perspective.name}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setIndex(i)}
                      className={cn(
                        "relative rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-[#569eff]/60",
                        selected
                          ? "text-white"
                          : "text-[#8fb0c6] hover:text-white",
                      )}
                    >
                      {selected && (
                        <motion.span
                          layoutId="hero-tab-pill"
                          className="absolute inset-0 rounded-full bg-[#1677ff]"
                          transition={{
                            type: "spring",
                            stiffness: 400,
                            damping: 32,
                          }}
                        />
                      )}
                      <span className="relative z-10">
                        {perspective.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Conteúdo com transição entre abas */}
              <div aria-live="polite" className="min-h-[128px]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={current.name}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                  >
                    <h3 className="mt-5 text-lg font-semibold tracking-tight text-white">
                      {current.title}
                    </h3>
                    <p className="mt-3 text-sm leading-6 text-[#a9c1d2]">
                      {current.text}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              <Link
                href={current.href}
                className="group inline-flex items-center gap-2 rounded-full bg-[#1677ff]/15 px-4 py-2 text-sm font-semibold text-[#8fc0ff] transition-colors duration-300 hover:bg-[#1677ff] hover:text-white"
              >
                {current.label}
                <ArrowUpRight
                  size={16}
                  className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
            </div>
          </div>
        </motion.div>
      </div>

     
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2, duration: 0.8 }}
        className="relative z-10 flex justify-center pb-8"
      >
        
      </motion.div>
    </section>
  );
}