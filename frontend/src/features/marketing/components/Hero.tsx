"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ArrowRight, MoveDown, ScanLine } from "lucide-react";
import { perspectives } from "../data/perspectives";

export function Hero() {
  const [index, setIndex] = useState(0);
  const item = perspectives[index];
  return (
    <section className="relative flex min-h-dvh flex-col overflow-hidden bg-[#062637] pt-28 text-white lg:pt-30">
      <div className="pointer-events-none absolute inset-y-0 right-0 w-full opacity-45 [mask-image:linear-gradient(90deg,transparent,black_40%)] md:w-[60%]">
        <Image
          src="/images/atlas-generated/empreendedora-hero.png"
          alt="Empreendedora olhando para novas possibilidades"
          fill
          priority
          sizes="(max-width:850px) 100vw, 60vw"
          className="object-cover object-[70%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#062637] via-[#062637]/20 to-transparent" />
      </div>
      <div className="mx-auto w-[calc(100%-40px)] max-w-[1360px] md:w-[calc(100%-56px)] xl:w-[calc(100%-96px)] relative z-10 grid flex-1 items-center gap-14 py-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,.85fr)] lg:gap-16 lg:py-16">
        <div>
          <p className="mb-8 text-[11px] font-semibold tracking-[.13em] text-blue-300">
              INTELIGÊNCIA EM CONTRATAÇÕES PÚBLICAS
          </p>
          <h1 className="text-[clamp(46px,5.7vw,88px)] leading-[1.04] font-medium tracking-[-.06em]">
            Entre dados
            <br />e decisões,
            <br />
            <span className="text-[#7db4ff]">novos caminhos.</span>
          </h1>
          <p className="mt-8 max-w-[450px] text-base leading-8 text-[#b0c4d3] md:text-lg">
            Oportunidades para sua empresa. Perspectivas para a gestão pública.
            Encontre o que importa em um mercado de possibilidades.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              className="inline-flex min-h-12 items-center gap-3 rounded-[3px] bg-[#1677ff] px-5 text-sm font-medium text-white hover:bg-[#0868e9]"
              href="/poder-publico"
            >
              Explorar dados públicos <ArrowUpRight size={17} />
            </Link>
{/*             <Link
              className="inline-flex min-h-12 items-center gap-3 rounded-[3px] border border-white/25 bg-white/5 px-5 text-sm font-medium text-white hover:bg-white/10"
              href="/login"
            >
              Acessar o Atlas <ArrowRight size={16} />
            </Link> */}
          </div>
        </div>
        {/* <div className="min-w-0 lg:pt-12">
          <p className="mb-3 font-mono text-[10px] tracking-wider text-blue-200">
            01 / NOVAS PERSPECTIVAS PARA DECIDIR
          </p>
          <div className="rounded-[3px] border border-white/30 bg-white/95 p-6 text-[#123b54] shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 font-mono text-[9px] tracking-wide text-[#3c768e]">
              <span className="inline-flex items-center gap-2">
                <ScanLine size={14} /> ATLAS · INTELIGÊNCIA
              </span>
              <span>EXPLORE A BASE</span>
            </div>
            <div
              className="mt-5 flex gap-4 text-xs"
              aria-label="Perspectivas do Atlas"
            >
              {perspectives.map((perspective, i) => (
                <button
                  key={perspective.name}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-pressed={index === i}
                  className={`border-b-2 pb-2 ${index === i ? "border-[#1677ff] text-[#1677ff]" : "border-transparent text-slate-500 hover:text-[#123b54]"}`}
                >
                  {perspective.name}
                </button>
              ))}
            </div>
            <div aria-live="polite" className="min-h-42">
              <h3 className="mt-6 text-xl font-semibold tracking-tight">
                {item.title}
              </h3>
              <p className="mt-5 text-sm leading-7 text-slate-500">
                {item.text}
              </p>
            </div>
            <Link
              className="my-6 inline-flex items-center gap-3 text-sm font-semibold text-[#116ae3] hover:underline"
              href={item.href}
            >
              {item.label} <ArrowUpRight size={16} />
            </Link>
            <div className="flex items-center gap-3 border-t border-slate-200 pt-4 font-mono text-[9px] text-slate-500">
              <span>DADOS PÚBLICOS</span>
              <span className="h-px flex-1 bg-slate-300" />
              <span>NOVAS PERSPECTIVAS</span>
              <ArrowUpRight size={14} />
            </div>
          </div>
          <p className="mt-6 max-w-sm border-l border-blue-300/50 pl-4 text-sm leading-6 text-[#b3d1e8]">
            Uma visão organizada do mercado.
            <br />
            Um ponto de partida para ir mais longe.
          </p>
        </div> */}
      </div>
    </section>
  );
}
