import Image from "next/image";
import Link from "next/link";

const steps = [
  {
    title: "Reunimos",
    text: "Buscamos os dados de licitações e despesas empenhadas que os municípios publicam.",
  },
  {
    title: "Organizamos",
    text: "Cada compra é classificada por município, ano e porte da empresa que venceu.",
  },
  {
    title: "Mostramos",
    text: "Indicadores e gráficos para quem decide, e oportunidades de licitação para quem vende.",
  },
];

export function About() {
  return (
    <section id="sobre" className="scroll-mt-20 bg-white py-16 lg:py-24">
      <div className="ds-wrap">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <h2 className="text-[clamp(28px,3vw,38px)] leading-[1.12] font-semibold">
              Os dados já são públicos. O Atlas faz com que sejam fáceis de
              usar.
            </h2>
            <p className="mt-5 max-w-[480px] text-muted-foreground">
              Entre editais, prazos e milhares de registros, é difícil enxergar
              o todo. O Atlas transforma essa base em respostas diretas para
              gestores públicos e para empresas que querem vender para o
              governo.
            </p>
          </div>
          <ol className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[44px_1fr] items-start gap-4 bg-white p-6"
              >
                <span className="ds-display flex size-11 items-center justify-center rounded-full bg-tint text-lg font-semibold text-[#084aa8]">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-xl font-semibold">{step.title}</h3>
                  <p className="mt-1 text-muted-foreground">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <figure className="mt-12 rounded-3xl bg-canvas p-3 sm:p-5 lg:mt-16">
          <Image
            src="/images/atlas/painel-aberto.png"
            alt="Painel aberto do Atlas mostrando Aquiraz em 2025: valor total empenhado, participação das micro e pequenas empresas e dois gráficos por porte"
            width={2496}
            height={2052}
            sizes="(max-width: 1264px) 100vw, 1160px"
            className="h-auto w-full rounded-2xl border border-line shadow-[0_20px_50px_-24px_rgb(0_30_45/0.35)]"
          />
          <figcaption className="flex flex-wrap items-center justify-between gap-3 px-2 pt-4 text-[15px] text-muted-foreground sm:px-1">
            <span>O painel aberto do Atlas, com os dados de Aquiraz em 2025.</span>
            <Link
              href="/poder-publico"
              className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
            >
              Abrir o painel
            </Link>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
