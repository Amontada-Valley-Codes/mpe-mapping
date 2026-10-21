import type { ReactNode } from "react";
import { Brand } from "./Brand";

/** Páginas de estado (404, 403, erro) no modelo v2: texto grande e dois caminhos claros. */
export function StatePage({
  kicker,
  title,
  text,
  children,
  full = true,
}: {
  kicker: string;
  title: string;
  text: string;
  children: ReactNode;
  full?: boolean;
}) {
  return (
    <main
      className={`flex flex-col items-center justify-center gap-5 bg-[#f3f6f9] px-4 py-16 text-center text-ink ${full ? "min-h-screen" : "min-h-[60vh] rounded-2xl"}`}
    >
      {full && <Brand className="h-8" />}
      <p className="text-sm font-bold tracking-[0.14em] text-[#3d5466]">
        {kicker}
      </p>
      <h1 className="max-w-[640px] text-[clamp(26px,3vw,34px)] leading-tight font-extrabold tracking-[-0.02em]">
        {title}
      </h1>
      <p className="max-w-[520px] text-[17px] text-[#22394a]">{text}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>
    </main>
  );
}

export const stateBtn =
  "inline-flex min-h-[52px] items-center rounded-xl bg-ink px-6 text-base font-bold text-white hover:bg-[#123a52]";
export const stateBtnOutline =
  "inline-flex min-h-[52px] items-center rounded-xl border-[1.5px] border-[#c9d5e0] bg-white px-6 text-base font-bold text-ink hover:border-ink";
