import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";

const groups = [
  {
    name: "Poder Público",
    tag: "Aberto, sem cadastro",
    tagClass: "ds-tag-teal",
    bar: "bg-teal",
    image: "/images/atlas/painel-graficos.png",
    alt: "Gráficos de valor empenhado e de empresas vencedoras por porte",
    fit: "object-cover object-left-top",
    text: "Uma prévia dos dados de cada município: o suficiente para entender o cenário.",
    items: [
      "Valor total empenhado no ano",
      "Participação das micro e pequenas empresas",
      "Gráficos de valor e de empresas por porte",
    ],
    href: "/poder-publico",
    cta: "Abrir dados públicos",
    ctaClass: "ds-btn-outline",
  },
  {
    name: "Gestor Público",
    tag: "Assinatura",
    tagClass: "ds-tag-blue",
    bar: "bg-brand",
    image: "/images/atlas-generated/gestores-analise-v1.png",
    alt: "Dois gestores analisando documentos em uma mesa de reunião",
    fit: "object-cover",
    text: "Todas as análises do Atlas para acompanhar e comparar municípios.",
    items: [
      "Evolução mês a mês e ano a ano",
      "Origem dos fornecedores e natureza das despesas",
      "Comparação de até quatro municípios",
      "Download em PDF e em planilha (CSV)",
    ],
    href: "/cadastro?perfil=gestor",
    cta: "Criar conta de gestor",
    ctaClass: "ds-btn-primary",
  },
  {
    name: "Empresa",
    tag: "Assinatura",
    tagClass: "ds-tag-amber",
    bar: "bg-amber",
    image: "/images/atlas-generated/empreendedora-operacao-v1.png",
    alt: "Empresária em seu estoque, com caixas de produtos ao fundo",
    fit: "object-cover object-[70%_center]",
    text: "Licitações que combinam com o que a sua empresa vende, sem garimpar editais.",
    items: [
      "Oportunidades compatíveis com o seu perfil",
      "Acompanhamento dos processos de interesse",
      "Filtros por categoria e localidade",
      "Perfil e documentos em um só lugar",
    ],
    href: "/cadastro?perfil=empresa",
    cta: "Cadastrar empresa",
    ctaClass: "ds-btn-primary",
  },
];

export function Audience() {
  return (
    <section id="publicos" className="scroll-mt-20 bg-canvas py-16 lg:py-24">
      <div className="ds-wrap">
        <div className="max-w-[640px]">
          <h2 className="text-[clamp(28px,3vw,38px)] leading-[1.12] font-semibold">
            Três formas de usar o Atlas
          </h2>
          <p className="mt-4 text-muted-foreground">
            Comece pelo painel aberto. Quando precisar de mais, escolha o
            acesso que combina com o seu trabalho.
          </p>
        </div>
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {groups.map((group) => (
            <article
              key={group.name}
              className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white"
            >
              <div className="relative aspect-[16/9] bg-canvas">
                <Image
                  src={group.image}
                  alt={group.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 380px"
                  className={group.fit}
                />
              </div>
              <div className={`h-1.5 ${group.bar}`} aria-hidden />
              <div className="flex flex-1 flex-col p-6 sm:p-7">
                <span className={`ds-tag self-start ${group.tagClass}`}>
                  {group.tag}
                </span>
                <h3 className="mt-4 text-2xl font-semibold">{group.name}</h3>
                <p className="mt-2 text-muted-foreground">{group.text}</p>
                <ul className="mt-5 grid gap-2.5 text-[15px]">
                  {group.items.map((item) => (
                    <li key={item} className="flex gap-2.5">
                      <Check
                        size={18}
                        className="mt-0.5 shrink-0 text-teal"
                        aria-hidden
                      />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  href={group.href}
                  className={`ds-btn mt-7 self-start ${group.ctaClass}`}
                >
                  {group.cta}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
