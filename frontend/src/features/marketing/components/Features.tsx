
import { Search, Bookmark, ChartNoAxesCombined } from "lucide-react";
import { features } from "../data/features";

const icons = [Search, Bookmark, ChartNoAxesCombined];

export function Features() {
  return (
    <section
      id="funcionalidades"
      className="scroll-mt-5 bg-white py-18 text-[#082638] md:py-24 xl:py-30"
    >
      <div className="mx-auto grid w-[calc(100%-40px)] max-w-[1360px] gap-12 md:w-[calc(100%-56px)] lg:grid-cols-[1fr_1.3fr] lg:gap-18 xl:w-[calc(100%-96px)]">
        <div>
          <p className="mb-6 text-xs font-semibold tracking-[.12em] text-[#1677ff]">
            INTELIGÊNCIA NA PRÁTICA
          </p>

          <h2 className="text-[clamp(36px,3.25vw,52px)] leading-[1.16] font-semibold tracking-[-.045em]">
            Mais foco no que importa.
          </h2>

          <p className="mt-7 text-base leading-8 text-slate-500">
            Ferramentas que simplificam a jornada, do primeiro filtro à próxima
            decisão.
          </p>
        </div>

        <div>
          {features.map((feature, i) => {
            const Icon = icons[i] ?? Search;

            return (
              <article
                key={feature.title}
                className="grid grid-cols-[52px_1fr] items-center gap-5 border-b border-[#d5e1eb] py-7 first:border-t"
              >
                <div className="flex h-full items-center justify-center">
                  <Icon
                    size={27}
                    strokeWidth={1.5}
                    className="text-[#1677ff]"
                  />
                </div>

                <div>
                  <h3 className="text-2xl font-semibold tracking-tight">
                    {feature.title}
                  </h3>

                  <p className="mt-4 text-[15px] leading-7 text-slate-600">
                    {feature.text}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
