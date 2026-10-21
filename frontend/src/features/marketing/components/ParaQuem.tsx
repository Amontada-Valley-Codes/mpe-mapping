"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

const PERFIS = {
  gestor: {
    aba: "Sou gestor público",
    kicker: "PARA GESTORES PÚBLICOS",
    titulo: "Acompanhe as compras do município com números claros.",
    img: "/images/atlas-generated/gestores-analise-v1.png",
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
    cta: "Criar conta de gestor",
    href: "/cadastro?perfil=gestor",
  },
  empresa: {
    aba: "Tenho uma empresa",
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
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const p = PERFIS[aud];

  return (
    <section
      id="para-quem"
      aria-labelledby="t-quem"
      className="scroll-mt-20 bg-[#f3f6f9] py-14 sm:py-20 lg:py-24"
    >
      <div className="ds-wrap flex flex-col gap-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <h2
            id="t-quem"
            className="max-w-[620px] text-[clamp(30px,3.2vw,44px)] leading-[1.1] font-extrabold tracking-[-0.025em]"
          >
            Quem decide e quem vende olhando para os mesmos dados
          </h2>
          <div
            role="tablist"
            aria-label="Escolha o seu perfil"
            className="flex w-full gap-1 rounded-[14px] border border-[#d5dee7] bg-white p-1 sm:w-auto"
          >
            {KEYS.map((k, i) => {
              const on = aud === k;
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
                  onClick={() => setAud(k)}
                  onKeyDown={(e) => {
                    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                    const next = KEYS[(i + 1) % KEYS.length];
                    setAud(next);
                    tabs.current[KEYS.indexOf(next)]?.focus();
                  }}
                  className={`min-h-12 flex-1 rounded-[10px] px-3 text-[15px] font-bold whitespace-nowrap sm:flex-none sm:px-5 sm:text-base ${on ? "bg-ink text-white" : "text-[#22394a] hover:bg-[#eef4fb]"}`}
                >
                  {PERFIS[k].aba}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="painel-perfil"
          role="tabpanel"
          aria-labelledby={`aba-${aud}`}
          className="grid overflow-hidden rounded-3xl border border-line bg-white md:grid-cols-2"
        >
          <div className="relative min-h-[260px] md:min-h-[440px]">
            <Image
              src={p.img}
              alt={p.alt}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className={`object-cover ${p.pos}`}
            />
          </div>
          <div className="flex flex-col gap-6 p-7 sm:p-10 lg:p-12">
            <div>
              <p className="mb-2 text-sm font-bold tracking-[0.14em] text-[#3d5466]">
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
                    className="inline-flex size-9 flex-none items-center justify-center rounded-full bg-[#eef4fb] text-base font-extrabold text-[#0b4fb3]"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-lg font-bold">{s.t}</p>
                    <p className="text-base text-[#3d5466]">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link
              href={p.href}
              className="mt-auto inline-flex min-h-[54px] items-center gap-2.5 self-start rounded-xl bg-ink px-6 text-[17px] font-extrabold text-white hover:bg-[#123a52]"
            >
              {p.cta}
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
