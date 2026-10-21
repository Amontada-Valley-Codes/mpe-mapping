import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { PLAN, PLANS, currency } from "@/shared/config/product";

const gestor = PLANS.find((p) => p.role === "gestor")!;

const PLANOS = [
  {
    nome: "Consulta pública",
    para: "Para qualquer pessoa",
    preco: "Grátis",
    periodo: "sem cadastro",
    itens: [
      "Indicadores gerais por município e ano",
      "Valor por porte: ME, EPP e demais",
      "Prévia dos gráficos de compras",
    ],
    cta: "Ver dados públicos",
    href: "/poder-publico",
    escuro: false,
  },
  {
    nome: "Empresa",
    para: PLAN.name,
    preco: currency(PLAN.monthlyPrice),
    periodo: "/mês",
    itens: [
      "Oportunidades compatíveis com o seu perfil",
      "Lista de oportunidades acompanhadas",
      "Busca e filtros de licitações",
    ],
    cta: "Cadastrar minha empresa",
    href: "/cadastro?perfil=empresa",
    escuro: false,
  },
  {
    nome: "Gestor Público",
    para: "Para prefeituras e órgãos",
    preco: currency(gestor.monthlyPrice),
    periodo: "/mês",
    itens: [
      "Todas as análises do painel",
      "Comparação entre municípios",
      "Download dos dados e relatórios",
    ],
    cta: "Criar conta de gestor",
    href: "/cadastro?perfil=gestor",
    escuro: true,
  },
];

export function Planos() {
  return (
    <section
      id="planos"
      aria-labelledby="t-planos"
      className="scroll-mt-20 py-14 sm:py-20 lg:py-24"
    >
      <div className="ds-wrap flex flex-col gap-8">
        <div className="max-w-[680px]">
          <h2
            id="t-planos"
            className="text-[clamp(30px,3.2vw,44px)] leading-[1.1] font-extrabold tracking-[-0.025em]"
          >
            Planos simples, um preço por mês
          </h2>
          <p className="mt-3 text-lg text-[#22394a]">
            A consulta por município continua gratuita. Assine quando precisar
            de mais.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {PLANOS.map((c) => (
            <article
              key={c.nome}
              className={`flex flex-col gap-[18px] rounded-[20px] border p-7 sm:p-8 ${c.escuro ? "border-ink bg-ink text-white" : "border-line bg-white"}`}
            >
              <div>
                <h3 className="text-[22px] font-extrabold">{c.nome}</h3>
                <p
                  className={`mt-1 text-base ${c.escuro ? "text-[#a9c1d3]" : "text-[#3d5466]"}`}
                >
                  {c.para}
                </p>
              </div>
              <p>
                <strong className="text-[36px] tracking-[-0.03em] tabular-nums">
                  {c.preco}
                </strong>{" "}
                <span
                  className={`text-base ${c.escuro ? "text-[#a9c1d3]" : "text-[#3d5466]"}`}
                >
                  {c.periodo}
                </span>
              </p>
              <ul className="flex flex-col gap-2.5">
                {c.itens.map((i) => (
                  <li key={i} className="flex items-start gap-2.5 text-base">
                    <Check
                      size={20}
                      strokeWidth={2.6}
                      className={`mt-0.5 flex-none ${c.escuro ? "text-[#7fe0a8]" : "text-[#17603f]"}`}
                      aria-hidden
                    />
                    {i}
                  </li>
                ))}
              </ul>
              <Link
                href={c.href}
                className={`mt-auto inline-flex min-h-[54px] items-center justify-center rounded-xl border-[1.5px] px-5 text-[17px] font-extrabold ${c.escuro ? "border-white bg-white text-ink hover:bg-[#eef4fb]" : "border-ink bg-white text-ink hover:bg-[#eef4fb]"}`}
              >
                {c.cta}
              </Link>
            </article>
          ))}
        </div>
        <p className="text-sm text-[#3d5466]">
          A plataforma está em validação. Os cadastros e pagamentos desta fase
          são demonstrativos, sem cobrança.
        </p>
      </div>
    </section>
  );
}

const FAQ = [
  {
    p: "Preciso pagar para ver os dados do meu município?",
    r: "Não. A consulta por município é gratuita e não pede cadastro. A assinatura libera as análises completas e, para empresas, as oportunidades de licitação.",
  },
  {
    p: "De onde vêm os dados?",
    r: "De fontes públicas oficiais: o TCE-CE, com as despesas empenhadas dos municípios, e o PNCP, o Portal Nacional de Contratações Públicas. O Atlas organiza esses dados e os transforma em gráficos e indicadores.",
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
          Dúvidas comuns
        </h2>
        <div className="flex flex-col gap-2.5">
          {FAQ.map((f) => (
            <details
              key={f.p}
              className="group rounded-[14px] border border-line bg-white"
            >
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-[14px] px-5 py-3 text-lg font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#91b9e7] sm:px-6 [&::-webkit-details-marker]:hidden">
                {f.p}
                <Plus
                  size={22}
                  strokeWidth={2.2}
                  aria-hidden
                  className="flex-none transition-transform duration-200 group-open:rotate-45"
                />
              </summary>
              <p className="px-5 pb-5 text-[17px] leading-relaxed text-[#22394a] sm:px-6 sm:pb-6">
                {f.r}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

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
          <p className="mt-3 text-lg text-[#c9dbe8]">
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
