import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const groups = [
  {
    label: "PARA EMPRESAS",
    title: "Seu negócio pode chegar mais longe.",
    text: "Descubra contratações compatíveis com sua atuação, organize oportunidades e acompanhe cada próximo passo.",
    image: "/images/atlas-generated/empreendedora-operacao-v1.png",
    alt: "Empreendedora em sua operação de fornecimento",
    href: "/cadastro?perfil=empresa",
    link: "Quero encontrar oportunidades",
  },
  {
    label: "PARA GESTORES PÚBLICOS",
    title: "Decisões melhores começam com dados.",
    text: "Entenda a participação das empresas, compare indicadores e explore o cenário das contratações públicas.",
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
      className="scroll-mt-5 bg-[#062637] py-18 text-white md:py-24 xl:py-30"
    >
      <div className="mx-auto w-[calc(100%-40px)] max-w-[1360px] md:w-[calc(100%-56px)] xl:w-[calc(100%-96px)]">
        <div className="mb-12 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div>
            <p className="mb-6 text-xs font-semibold tracking-[.12em] text-blue-300">
              DUAS PERSPECTIVAS. UM MESMO ATLAS.
            </p>
            <h2 className="text-[clamp(36px,3.25vw,52px)] leading-[1.16] font-semibold tracking-[-.045em]">
              Feito para quem quer
              <br />
              enxergar mais longe.
            </h2>
          </div>
          <p className="text-base leading-7 text-[#b0c4d3]">
            Da próxima oportunidade da sua empresa
            <br className="hidden md:block" /> à próxima decisão da gestão
            pública.
          </p>
        </div>
        <div className="grid gap-7 md:grid-cols-2">
          {groups.map((group) => (
            <article
              key={group.label}
              className="overflow-hidden rounded-[3px] border border-white/20 bg-white text-[#082638]"
            >
              <div className="relative h-[260px] md:h-[320px] xl:h-[365px]">
                <Image
                  src={group.image}
                  alt={group.alt}
                  fill
                  sizes="(max-width:768px) 100vw, 50vw"
                  className="object-cover object-center"
                />
              </div>
              <div className="p-7 md:p-9">
                <p className="mb-4 text-xs font-semibold tracking-[.12em] text-[#1677ff]">
                  {group.label}
                </p>
                <h3 className="text-2xl leading-snug font-semibold tracking-tight md:text-[27px]">
                  {group.title}
                </h3>
                <p className="my-5 text-[15px] leading-7 text-slate-600">
                  {group.text}
                </p>
                <Link
                  href={group.href}
                  className="inline-flex items-center gap-3 text-sm font-semibold text-[#116ae3] hover:underline"
                >
                  {group.link} <ArrowUpRight size={17} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
