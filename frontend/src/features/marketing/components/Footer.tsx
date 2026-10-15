import Link from "next/link";
import { Brand } from "@/shared/components/Brand";

const links = [
  { label: "Dados públicos", href: "/poder-publico" },
  { label: "Planos", href: "/#planos" },
  { label: "Entrar", href: "/login" },
  { label: "Criar conta", href: "/cadastro" },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="ds-wrap flex flex-wrap items-center justify-between gap-5 py-9">
        <Brand className="h-7" />
        <nav aria-label="Rodapé">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center text-base text-ink underline-offset-4 hover:text-[#0b4fb3] hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="w-full text-sm text-[#3d5466]">
          © {new Date().getFullYear()} Atlas. Dados públicos do TCE-CE e do
          PNCP.
        </p>
      </div>
    </footer>
  );
}
