"use client";
import { useRef, useState } from "react";
import { CADASTRO_GESTOR } from "@/shared/config/routes";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Building2, Landmark, Repeat } from "lucide-react";

const PERFIS = {
  gestor: {
    aba: "Sou gestor público",
    icon: Landmark,
    kicker: "PARA GESTORES PÚBLICOS",
    titulo: "Acompanhe as compras do município com números claros.",
    img: "/images/atlas-generated/equipe.webp",
    alt: "Dois gestores analisando documentos em uma mesa de reunião",
    pos: "object-center",
    passos: [
      { t: "Crie sua conta de gestor", d: "Nome, e-mail, órgão e senha." },
      {
        t: "Veja os indicadores do município",
        d: "Valor por porte, evolução mês a mês e ano a ano.",
      },
      {
        t: "Aprofunde as análises",
        d: "Origem dos fornecedores, natureza das despesas e comparação entre municípios.",
      },
    ],
    cta: "Começar com a conta grátis",
    href: CADASTRO_GESTOR,
  },
  empresa: {
    aba: "Tenho uma empresa",
    icon: Building2,
    kicker: "PARA EMPRESAS",
    titulo: "Encontre as licitações que combinam com o seu negócio.",
    img: "/images/atlas-generated/empreendedora-operacao-v1.png",
    alt: "Empresária em seu estoque, com caixas de produtos ao fundo",
    pos: "object-[70%_center]",
    passos: [
      {
        t: "Cadastre a empresa pelo CNPJ",
        d: "Os documentos são enviados e validados no próprio cadastro.",
      },
      {
        t: "Diga o que você vende e onde atua",
        d: "O perfil define quais oportunidades aparecem para você.",
      },
      {
        t: "Acompanhe as oportunidades compatíveis",
        d: "Prazos e requisitos de cada processo em um só lugar.",
      },
    ],
    cta: "Cadastrar minha empresa",
    href: "/cadastro?perfil=empresa",
  },
} as const;
type Key = keyof typeof PERFIS;
const KEYS: Key[] = ["gestor", "empresa"];

export function ParaQuem() {
  const [aud, setAud] = useState<Key>("gestor");
  // Só para o fade de imagem e texto: na primeira carga não anima.
  const [touched, setTouched] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const p = PERFIS[aud];

  const select = (k: Key) => {
    setAud(k);
    setTouched(true);
  };

  return (
    <section
      id="para-quem"
      aria-labelledby="t-quem"
      className="scroll-mt-20 bg-[#f3f6f9] py-14 sm:py-20 lg:py-24"
    >
      <div className="ds-wrap flex flex-col gap-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <h2
            id="t-quem"
            className="max-w-[620px] text-[clamp(30px,3.2vw,44px)] leading-[1.1] font-extrabold tracking-[-0.025em] text-balance"
          >
            Quem decide e quem vende olhando para os mesmos dados
          </h2>

          {/* Seletor de perfil: à direita do título no desktop, alinhado à borda do card */}
          <div className="flex w-full max-w-[580px] flex-col gap-3 lg:w-[520px] lg:shrink-0">
            <p className="flex items-center gap-2 text-[15px] font-bold text-info">
              <Repeat size={18} aria-hidden />
              Escolha o seu perfil
            </p>

            <div className="relative w-full">
              <div
                role="tablist"
                aria-label="Escolha o seu perfil"
                className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border-2 border-ink/10 bg-white p-1.5 shadow-[0_18px_40px_-22px_rgba(0,30,45,0.45)]"
              >
                {KEYS.map((k, i) => {
                  const on = aud === k;
                  const Icon = PERFIS[k].icon;
                  return (
                    <button
                      key={k}
                      ref={(el) => {
                        tabs.current[i] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`aba-${k}`}
                      aria-selected={on}
                      aria-controls="painel-perfil"
                      tabIndex={on ? 0 : -1}
                      onClick={() => select(k)}
                      onKeyDown={(e) => {
                        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft")
                          return;
                        const dir = e.key === "ArrowRight" ? 1 : -1;
                        const next =
                          KEYS[(i + dir + KEYS.length) % KEYS.length];
                        select(next);
                        tabs.current[KEYS.indexOf(next)]?.focus();
                      }}
                      className={`relative flex min-h-16 items-center justify-center gap-2.5 rounded-xl px-3 text-[15px] font-extrabold transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-[#1677ff] sm:px-5 sm:text-[17px] ${on ? "text-white" : "text-ink hover:bg-[#eef4fb]"}`}
                    >
                      {/* Pílula que desliza até a opção escolhida */}
                      {on && (
                        <motion.span
                          layoutId="para-quem-pill"
                          className="absolute inset-0 rounded-xl bg-ink"
                          transition={{
                            type: "spring",
                            stiffness: 400,
                            damping: 34,
                          }}
                        />
                      )}

                      <Icon
                        size={22}
                        aria-hidden
                        className="relative z-10 shrink-0"
                      />
                      <span className="relative z-10">{PERFIS[k].aba}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div
          id="painel-perfil"
          role="tabpanel"
          aria-labelledby={`aba-${aud}`}
          className="grid overflow-hidden rounded-3xl border border-line bg-white md:grid-cols-2"
        >
          <div className="relative min-h-[260px] overflow-hidden md:min-h-[440px]">
            <motion.div
              key={aud}
              className="absolute inset-0"
              initial={touched ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            >
              <Image
                src={p.img}
                alt={p.alt}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className={`object-cover ${p.pos}`}
              />
            </motion.div>
          </div>

          <motion.div
            key={`${aud}-texto`}
            initial={touched ? { opacity: 0, y: 8 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="flex flex-col gap-6 p-7 sm:p-10 lg:p-12"
          >
            <div>
              <p className="mb-2 text-sm font-bold tracking-[0.14em] text-ink-3">
                {p.kicker}
              </p>
              <h3 className="text-[28px] leading-[1.2] font-extrabold tracking-[-0.015em]">
                {p.titulo}
              </h3>
            </div>
            <ol className="flex flex-col gap-[18px]">
              {p.passos.map((s, i) => (
                <li key={s.t} className="flex items-start gap-4">
                  <span
                    aria-hidden
                    className="inline-flex size-9 flex-none items-center justify-center rounded-full bg-[#eef4fb] text-base font-extrabold text-info"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-lg font-bold">{s.t}</p>
                    <p className="text-base text-ink-3">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link
              href={p.href}
              className="mt-auto inline-flex min-h-[54px] items-center gap-2.5 self-start rounded-xl bg-ink px-6 text-[17px] font-extrabold text-white hover:bg-primary-hover"
            >
              {p.cta}
              <ArrowRight size={18} aria-hidden />
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
