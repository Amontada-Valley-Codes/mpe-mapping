import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Brand } from "@/shared/components/Brand";

// Mesma largura do menu e do hero (até 1360px).
const WRAP =
  "mx-auto w-[min(1360px,calc(100%-40px))] md:w-[min(1360px,calc(100%-64px))] xl:w-[min(1360px,calc(100%-96px))]";

const groups = [
  {
    title: "Plataforma",
    links: [
      { label: "O que mostra", href: "/#retrato" },
      { label: "Planos", href: "/#planos" },
      { label: "Dúvidas", href: "/#duvidas" },
      { label: "Painel do município", href: "/poder-publico" },
    ],
  },
  {
    title: "Acesso",
    links: [
      { label: "Entrar", href: "/login" },
      { label: "Cadastrar empresa", href: "/cadastro?perfil=empresa" },
      { label: "Cadastrar gestor", href: "/cadastro/gratis?plano=gestor" },
    ],
  },
];

const sources = [
  { name: "TCE-CE", href: "https://www.tce.ce.gov.br" },
  { name: "PNCP", href: "https://pncp.gov.br" },
];

const heading = "mb-3 text-sm font-bold text-white";
const link =
  "inline-flex min-h-11 items-center text-[15px] text-[#b0c4d3] underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:outline-[#8fbfff]";

/** Rodapé do site público. `cta` mostra a chamada final (usada na landing). */
export function Footer({ cta = false }: { cta?: boolean } = {}) {
  return (
    <footer className="bg-ink text-white">
      {cta && (
        <div
          className={`${WRAP} flex flex-col gap-6 py-14 md:flex-row md:items-center md:justify-between lg:py-16`}
        >
          <div>
            <h2 className="text-[clamp(28px,3vw,40px)] leading-[1.1] font-extrabold tracking-[-0.025em]">
              Comece pelo seu município.
            </h2>
            <p className="mt-2 text-[17px] text-on-dark">
              Leva menos de um minuto e não precisa de cadastro.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/#busca"
              className="inline-flex min-h-12 items-center rounded-xl bg-white px-6 text-base font-extrabold text-ink hover:bg-[#eef4fb]"
            >
              Buscar meu município
            </Link>
            <Link
              href="/cadastro"
              className="inline-flex min-h-12 items-center rounded-xl border-[1.5px] border-white/30 px-6 text-base font-bold text-white hover:border-white"
            >
              Criar conta
            </Link>
          </div>
        </div>
      )}

      <div
        className={`${WRAP} grid grid-cols-2 gap-x-6 gap-y-8 py-10 sm:grid-cols-4 ${cta ? "border-t border-white/10" : ""}`}
      >
        <div className="col-span-2 flex flex-col gap-3 sm:col-span-1">
          <Brand dark className="h-7" />
          <p className="max-w-[260px] text-[15px] leading-6 text-[#b0c4d3]">
            Compras públicas municipais, organizadas para quem decide e para
            quem vende.
          </p>
        </div>

        {groups.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <h2 className={heading}>{g.title}</h2>
            <ul>
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={link}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <h2 className={heading}>Fontes oficiais</h2>
          <ul>
            {sources.map((s) => (
              <li key={s.name}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${link} gap-1`}
                >
                  {s.name}
                  <ArrowUpRight size={14} aria-hidden />
                  <span className="sr-only">(abre em nova aba)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-[#00141f]">
        <div
          className={`${WRAP} flex flex-col gap-1 py-5 text-sm text-[#8fa9bd] sm:flex-row sm:items-center sm:justify-between`}
        >
          <p>© {new Date().getFullYear()} Atlas</p>
          <p className="inline-flex items-center gap-2">
            <span aria-hidden className="size-2 rounded-full bg-[#f5b300]" />
            Plataforma em validação
          </p>
        </div>
      </div>
    </footer>
  );
}
