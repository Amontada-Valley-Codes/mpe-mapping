
import Link from "next/link";
import { ArrowRight, Mail, MapPin } from "lucide-react";
import { Brand } from "@/shared/components/Brand";

const navigation = [
  { label: "Sobre o Atlas", href: "/#sobre" },
  { label: "Para quem é", href: "/#para-quem" },
  { label: "Funcionalidades", href: "/#funcionalidades" },
  { label: "Novos territórios", href: "/#territorios" },
  { label: "Planos", href: "/#planos" },
];

const platform = [
  { label: "Acessar plataforma", href: "/login" },
  { label: "Criar conta", href: "/cadastro" },
  { label: "Para empresas", href: "/#para-quem" },
  { label: "Para gestores públicos", href: "/#para-quem" },
];

export function Footer() {
  return (
    <footer className="bg-[#062637] text-white">
      <div className="mx-auto w-[calc(100%-40px)] max-w-[1360px] md:w-[calc(100%-56px)] xl:w-[calc(100%-96px)]">
        <div className="grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:gap-12 lg:py-16">
          <div className="max-w-[350px]">
            <Brand dark />

            <p className="mt-5 text-[13px] leading-6 text-[#9bb6c8]">
              Inteligência para oportunidades e contratações públicas.
              O Atlas aproxima empresas e informações do mercado público
              em uma experiência organizada, acessível e estratégica.
            </p>

            <div className="mt-5 flex items-start gap-3 text-xs leading-5 text-[#789aaf]">
              <MapPin
                size={15}
                className="mt-0.5 shrink-0 text-[#79b1ff]"
              />
              <span>
                Conectando oportunidades em diferentes territórios.
              </span>
            </div>
          </div>

          <div>
            <h3 className="mb-5 text-sm font-semibold">
              Explorar
            </h3>

            <nav className="flex flex-col gap-3" aria-label="Explorar Atlas">
              {navigation.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="w-fit text-[13px] text-[#9bb6c8] transition-colors hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <h3 className="mb-5 text-sm font-semibold">
              Plataforma
            </h3>

            <nav className="flex flex-col gap-3" aria-label="Plataforma">
              {platform.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="w-fit text-[13px] text-[#9bb6c8] transition-colors hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <h3 className="mb-5 text-sm font-semibold">
              Institucional
            </h3>

            <p className="text-[13px] leading-6 text-[#9bb6c8]">
              Uma plataforma dedicada a facilitar o acesso às informações
              sobre oportunidades e contratações públicas.
            </p>

            <div className="mt-5 flex items-start gap-3">
              <Mail
                size={16}
                className="mt-0.5 shrink-0 text-[#79b1ff]"
              />

              <span className="text-[13px] text-[#9bb6c8]">
                Contato institucional
                <span className="mt-1 block text-[11px] text-[#789aaf]">
                  Canal de atendimento em definição
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/15 py-5 text-xs text-[#789aaf] md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} Atlas. Todos os direitos reservados.
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span>Inteligência para decisões melhores.</span>

            <Link
              href="/login"
              className="inline-flex items-center gap-2 text-[#b5cede] transition-colors hover:text-white"
            >
              Acessar o Atlas
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
