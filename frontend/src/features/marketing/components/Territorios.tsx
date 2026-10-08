
import {
  Building2,
  Search,
  ChartNoAxesCombined,
  SlidersHorizontal,
} from "lucide-react";

import { Brand } from "@/shared/components/Brand";

const connections = [
  {
    title: "Empresas",
    icon: Building2,
    position: "left-[5%] top-[17%]",
  },
  {
    title: "Oportunidades",
    icon: Search,
    position: "right-[5%] top-[17%]",
  },
  {
    title: "Dados públicos",
    icon: ChartNoAxesCombined,
    position: "left-[5%] bottom-[17%]",
  },
  {
    title: "Inteligência",
    icon: SlidersHorizontal,
    position: "right-[5%] bottom-[17%]",
  },
];

export function Territories() {
  return (
    <section
      id="territorios"
      className="relative isolate overflow-hidden bg-[#062637] text-white"
    >
      <div className="relative mx-auto grid min-h-[85svh] w-[calc(100%-40px)] max-w-[1320px] items-center gap-12 py-20 md:w-[calc(100%-80px)] lg:grid-cols-[1.15fr_1fr] lg:gap-20 lg:py-28">

        {/* Rede visual */}
        <div className="relative flex min-h-[370px] items-center justify-center sm:min-h-[440px] lg:min-h-[610px]">

          {/* Elementos de fundo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[-100px] opacity-[0.10] [background-image:radial-gradient(#7fb2dc_1px,transparent_1px)] [background-size:26px_26px]"
          />

          {/* Círculos centralizados na marca */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 size-[290px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#326789]/45 sm:size-[370px] lg:size-[450px]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 size-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#326789]/25 sm:size-[540px] lg:size-[640px]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 size-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#326789]/10 sm:size-[730px] lg:size-[820px]"
          />

          {/* Quatro cards, simétricos em relação ao centro */}
          <div className="pointer-events-none absolute inset-0 z-10 hidden sm:block">
            {connections.map((connection) => {
              const Icon = connection.icon;

              return (
                <div
                  key={connection.title}
                  className={`absolute flex items-center gap-3 border border-[#2d566c] bg-[#10364c]/95 px-4 py-3 text-xs font-medium whitespace-nowrap text-[#dae8f2] ${connection.position}`}
                >
                  <Icon
                    size={18}
                    strokeWidth={1.7}
                    className="shrink-0 text-[#569eff]"
                  />
                  {connection.title}
                </div>
              );
            })}
          </div>

          {/* Atlas central */}
          <div className="relative z-20 flex flex-col items-center gap-5">
            <div className="border border-[#367198]/60 bg-[#082638] px-10 py-8 shadow-[0_0_65px_#1677ff15]">
              <Brand dark />
            </div>

            <p className="text-center text-[10px] font-medium tracking-[0.18em] text-[#93b4cb]">
              CONEXÕES SEM FRONTEIRAS
            </p>
          </div>
        </div>

        {/* Conteúdo */}
        <div className="relative z-20">
          <p className="mb-7 text-xs font-semibold tracking-[0.14em] text-[#79b1ff]">
            UMA VISÃO QUE SE AMPLIA
          </p>

          <h2 className="text-[clamp(38px,3.5vw,56px)] leading-[1.13] font-semibold tracking-[-0.045em]">
            Novos territórios.
            <br />
            A mesma clareza.
          </h2>

          <p className="mt-8 max-w-[570px] text-base leading-8 text-[#b0c4d3] lg:text-lg">
            Uma plataforma pensada para conectar informações
            de diferentes municípios, estados e regiões.
            Explore as localidades disponíveis e encontre
            perspectivas para o seu negócio.
          </p>

          <div className="mt-9 flex flex-wrap gap-3">
            {["Municípios", "Estados", "Regiões"].map((item) => (
              <span
                key={item}
                className="border border-[#315368] bg-[#082e42]/30 px-4 py-2.5 text-xs font-medium text-[#d4e1ed]"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
