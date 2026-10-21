"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, Check } from "lucide-react";

import { Button } from "@/shared/ui/button";

const EASE = [0.22, 1, 0.36, 1] as const;

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12 } },
};

const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
};

const groups = [
  {
    label: "PARA EMPRESAS",
    title: "Seu negócio pode chegar mais longe.",
    text: "Descubra contratações compatíveis com sua atuação, organize oportunidades e acompanhe cada próximo passo.",
    points: ["Oportunidades compatíveis com o seu perfil", "Acompanhamento de cada próximo passo"],
    image: "/images/atlas-generated/empreendedora-operacao-v1.png",
    alt: "Empreendedora em sua operação de fornecimento",
    href: "/cadastro?perfil=empresa",
    link: "Quero encontrar oportunidades",
  },
  {
    label: "PARA GESTORES PÚBLICOS",
    title: "Decisões melhores começam com dados.",
    text: "Entenda a participação das empresas, compare indicadores e explore o cenário das contratações públicas.",
    points: ["Indicadores comparáveis entre territórios", "Visão do cenário das contratações"],
    image: "/images/atlas-generated/gestores-analise-v1.png",
    alt: "Equipe analisando documentos para tomar decisões",
    href: "/login?perfil=gestor",
    link: "Acessar como gestor",
  },
];

export function Audience() {
  return (
    <section
      id="publicos"
      className="relative scroll-mt-24 overflow-hidden bg-[#062637] py-16 text-white md:py-20 xl:py-24"
    >
      {/* Fundo estático */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:radial-gradient(#7fb2dc_1px,transparent_1px)] [background-size:28px_28px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 size-[640px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(22,119,255,0.16),transparent_65%)]"
      />

      <motion.div
        variants={container}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.15 }}
        className="relative mx-auto w-[calc(100%-40px)] max-w-[1100px] md:w-[calc(100%-56px)] xl:w-[calc(100%-96px)]"
      >
        {/* Cabeçalho */}
        <div className="mb-12 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div>
            <motion.p
                variants={item}
                className="mb-6 text-xs font-semibold tracking-[.12em] text-blue-300"
              >
                DUAS PERSPECTIVAS. UM MESMO ATLAS.
            </motion.p>

            <motion.h2
              variants={item}
              className="text-[clamp(36px,3.25vw,52px)] leading-[1.16] font-semibold tracking-[-.045em]"
            >
              Feito para quem quer
              <br />
              enxergar{" "}
              <span className="bg-gradient-to-r from-[#7db4ff] via-[#9cc8ff] to-[#569eff] bg-clip-text text-transparent">
                mais longe.
              </span>
            </motion.h2>
          </div>

          <motion.p
            variants={item}
            className="text-base leading-7 text-[#b0c4d3]"
          >
            Da próxima oportunidade da sua empresa
            <br className="hidden md:block" /> à próxima decisão da gestão
            pública.
          </motion.p>
        </div>

        {/* Cards */}
        <div className="grid gap-7 md:grid-cols-2">
          {groups.map((group) => (
            // Wrapper externo: só a entrada
            <motion.div key={group.label} variants={item}>
              {/* Div interno: só o hover */}
              <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white text-[#082638] shadow-[0_16px_40px_-20px_rgba(0,0,0,0.6)] transition-[transform,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2 hover:border-[#1677ff]/40 hover:shadow-[0_32px_64px_-24px_rgba(22,119,255,0.55)]">
                {/* Imagem */}
                <div className="relative h-[260px] overflow-hidden md:h-[300px] xl:h-[340px]">
                  <Image
                    src={group.image}
                    alt={group.alt}
                    fill
                    sizes="(max-width:768px) 100vw, 50vw"
                    className="object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#062637]/60 via-transparent to-transparent" />

                  <span className="absolute top-5 left-5 rounded-full bg-[#062637]/85 px-3.5 py-1.5 text-[11px] font-semibold tracking-[.12em] text-white">
                    {group.label}
                  </span>
                </div>

                {/* Conteúdo */}
                <div className="flex flex-1 flex-col p-7 md:p-9">
                  <h3 className="text-2xl leading-snug font-semibold tracking-tight md:text-[27px]">
                    {group.title}
                  </h3>
                  <p className="mt-4 text-[15px] leading-7 text-slate-600">
                    {group.text}
                  </p>

                  <ul className="mt-5 space-y-2.5">
                    {group.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-3 text-sm text-slate-600"
                      >
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-[#1677ff]/40 text-[#1677ff]">
                          <Check size={12} strokeWidth={2.5} />
                        </span>
                        {point}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-7">
                    <Button
                      nativeButton={false}
                      render={<Link href={group.href} />}
                      className="group/btn h-12 rounded-full bg-[#1677ff] px-6 text-sm font-medium text-white transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:bg-[#0868e9] hover:shadow-[0_12px_28px_-8px_rgba(22,119,255,0.75)]"
                    >
                      {group.link}
                      <ArrowUpRight className="size-[17px] transition-transform duration-300 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                    </Button>
                  </div>
                </div>
              </article>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </section>
  );
}