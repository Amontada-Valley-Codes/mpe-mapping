
import { Network } from "lucide-react";

export function About() {
  return (
    <section
      id="sobre"
      className="flex min-h-[75svh] items-center bg-white py-24 text-[#082638] lg:py-32"
    >
      <div className="mx-auto grid w-[calc(100%-40px)] max-w-[1320px] items-center gap-12 md:w-[calc(100%-80px)] lg:grid-cols-2 lg:gap-24">
        <div>
          <p className="mb-8 text-xs font-semibold tracking-[0.14em] text-[#1677ff]">
            MENOS COMPLEXIDADE. MAIS DIREÇÃO.
          </p>

          <h2 className="text-[clamp(40px,4vw,64px)] leading-[1.12] font-semibold tracking-[-0.045em]">
            Informação existe.
            <br />
            O que faltava era{" "}
            <span className="text-[#1677ff]">conexão.</span>
          </h2>
        </div>

        <div className="lg:pl-6">
          <p className="max-w-[590px] text-lg leading-[1.9] text-slate-600">
            Entre editais, prazos e milhares de dados,
            encontrar um caminho pode ser difícil.
            O Atlas aproxima empresas e contratações
            públicas com informação organizada e fácil
            de entender.
          </p>

          <div className="mt-10 flex items-center gap-4 border-t border-slate-200 pt-7">
            <Network
              size={24}
              strokeWidth={1.7}
              className="shrink-0 text-[#1677ff]"
            />

            <p className="text-sm font-medium text-[#082638]">
              Uma visão integrada. Muitas possibilidades.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
