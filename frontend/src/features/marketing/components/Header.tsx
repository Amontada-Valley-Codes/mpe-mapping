import Link from "next/link";
import { Brand } from "@/shared/components/Brand";

const links = [
  { label: "O que mostra", href: "/#retrato" },
  { label: "Para quem", href: "/#para-quem" },
  { label: "Planos", href: "/#planos" },
  { label: "Dúvidas", href: "/#duvidas" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white/95 backdrop-blur">
      <div className="ds-wrap flex min-h-[68px] items-center justify-between gap-4">
        <Brand className="h-[30px]" />
        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-7 text-base font-semibold text-ink md:flex"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="py-2 hover:text-[#0b4fb3]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center px-3 text-base font-bold text-ink hover:text-[#0b4fb3]"
          >
            Entrar
          </Link>
          <Link
            href="/cadastro"
            className="inline-flex min-h-11 items-center rounded-[10px] bg-ink px-4 text-base font-bold whitespace-nowrap text-white hover:bg-[#123a52]"
          >
            Criar conta
          </Link>
        </div>
      </div>
    </header>
  );
}
