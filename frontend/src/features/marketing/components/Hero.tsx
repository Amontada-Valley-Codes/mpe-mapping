import Image from "next/image";
import Link from "next/link";
import { HeroPreview } from "./HeroPreview";

export function Hero() {
  return (
    <section className="overflow-hidden bg-ink text-white">
      <div className="ds-wrap grid items-center gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] lg:gap-20 lg:py-20">
        <div>
          <h1 className="text-[clamp(34px,4.4vw,54px)] leading-[1.06] font-semibold">
            As compras públicas do seu município, em números fáceis de ler.
          </h1>
          <p className="mt-5 max-w-[540px] text-lg leading-relaxed text-[#c9dbe8]">
            O Atlas reúne os dados de licitações e despesas dos municípios e
            mostra quanto se compra, de quem se compra e quanto fica com as
            micro e pequenas empresas.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/poder-publico" className="ds-btn ds-btn-light">
              Ver dados públicos
            </Link>
            <Link href="/#planos" className="ds-btn ds-btn-on-dark">
              Conhecer os planos
            </Link>
          </div>
          <p className="mt-4 text-sm text-[#a9c1d3]">
            O painel público é aberto: não precisa de cadastro.
          </p>
        </div>
        <div className="relative lg:pb-14">
          <div className="relative aspect-[16/11] overflow-hidden rounded-2xl sm:aspect-[16/9] lg:aspect-[5/6]">
            <Image
              src="/images/atlas-generated/empreendedora-hero.png"
              alt="Empresária em seu escritório, segurando um tablet"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 46vw"
              className="object-cover object-[78%_center]"
            />
          </div>
          <div className="relative z-10 mx-3 -mt-16 sm:mx-auto sm:max-w-[400px] lg:absolute lg:bottom-0 lg:-left-20 lg:mx-0 lg:mt-0 lg:w-[372px]">
            <HeroPreview />
          </div>
        </div>
      </div>
    </section>
  );
}
