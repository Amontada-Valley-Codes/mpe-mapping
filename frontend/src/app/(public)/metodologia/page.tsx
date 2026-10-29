import Link from "next/link";
import { Header } from "@/features/marketing/components/Header";
import { Footer } from "@/features/marketing/components/Footer";
import { SETE_ELEMENTOS } from "@/features/analytics/natureza";
import { natureHelp } from "@/features/analytics/gestor-contracts";

export const metadata = {
  title: "Metodologia",
  description:
    "Como o Atlas calcula o gasto com compras dos municípios: os 7 elementos de despesa, o que fica de fora e as fontes.",
};

export default function Page() {
  return (
    <>
      <Header solid />
      <main className="bg-white text-ink">
        <div className="mx-auto flex max-w-[820px] flex-col gap-8 px-5 pt-32 pb-20 md:px-8">
          <nav aria-label="Você está em" className="text-sm text-muted-foreground">
            <Link href="/" className="-my-3 inline-block py-3 underline">
              Início
            </Link>{" "}
            › Metodologia
          </nav>
          <header className="flex flex-col gap-4">
            <h1 className="text-[clamp(32px,4vw,44px)] leading-[1.1] font-extrabold tracking-[-0.025em]">
              Como calculamos as compras do município
            </h1>
            <p className="text-lg text-[#22394a]">
              O Atlas mostra o que a prefeitura gasta comprando bens, serviços e
              obras. Para isso, somamos só 7 elementos de despesa. O resultado
              não é a despesa total do município.
            </p>
          </header>

          <section aria-labelledby="t-elementos" className="flex flex-col gap-3.5">
            <h2 id="t-elementos" className="text-[26px] font-bold">
              Os 7 elementos de despesa
            </h2>
            <div className="overflow-x-auto rounded-[14px] border border-line">
              <table className="w-full border-collapse text-left text-[15px]">
                <caption className="sr-only">
                  Elementos de despesa considerados pelo Atlas
                </caption>
                <thead>
                  <tr className="bg-canvas text-sm text-muted-foreground">
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Código
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Elemento
                    </th>
                    <th scope="col" className="hidden px-4 py-3 font-semibold sm:table-cell">
                      O que inclui
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {SETE_ELEMENTOS.map((e) => (
                    <tr key={e.codigo} className="border-t border-[#eef2f6]">
                      <td className="px-4 py-3 align-top font-bold">{e.codigo}</td>
                      <td className="px-4 py-3 font-semibold">
                        {e.nome}
                        {/* No celular, a explicação vem embaixo do nome. */}
                        <span className="mt-1 block font-normal text-muted-foreground sm:hidden">
                          {natureHelp(e.codigo)}
                        </span>
                      </td>
                      <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">
                        {natureHelp(e.codigo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="t-fora" className="flex flex-col gap-2.5">
            <h2 id="t-fora" className="text-[26px] font-bold">
              O que fica de fora
            </h2>
            <ul className="list-disc space-y-1.5 pl-6">
              <li>Folha de pagamento e encargos</li>
              <li>Juros e amortização de dívidas</li>
              <li>Repasses e transferências a outros órgãos</li>
              <li>Despesas classificadas em outros elementos</li>
            </ul>
          </section>

          <section aria-labelledby="t-fontes" className="flex flex-col gap-3">
            <h2 id="t-fontes" className="text-[26px] font-bold">
              De onde vêm os dados
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[14px] border border-line p-[18px]">
                <p className="font-bold">TCE-CE</p>
                <p className="mt-1 text-[15px] text-muted-foreground">
                  Despesas empenhadas dos municípios do Ceará.
                </p>
              </div>
              <div className="rounded-[14px] border border-line p-[18px]">
                <p className="font-bold">PNCP</p>
                <p className="mt-1 text-[15px] text-muted-foreground">
                  Portal Nacional de Contratações Públicas: editais e itens.
                </p>
              </div>
            </div>
            <p className="text-[15px] text-muted-foreground">
              Meses ainda não publicados aparecem vazios nos gráficos, nunca
              como zero. A mesma nota aparece no rodapé dos relatórios em PDF e
              CSV.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
