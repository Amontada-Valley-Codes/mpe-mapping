import Link from "next/link";
import { Check, Minus } from "lucide-react";

const rows: { label: string; open: boolean }[] = [
  { label: "Valor total empenhado e indicadores principais", open: true },
  { label: "Gráficos de valor e de empresas por porte", open: true },
  { label: "Consulta por município e ano", open: true },
  { label: "Evolução mês a mês e ano a ano", open: false },
  { label: "Origem dos fornecedores", open: false },
  { label: "Natureza das despesas", open: false },
  { label: "Distribuição entre os municípios", open: false },
  { label: "Comparação de até quatro municípios", open: false },
  { label: "Download em PDF e em planilha (CSV)", open: false },
];

function Mark({ on }: { on: boolean }) {
  return on ? (
    <span className="inline-flex items-center gap-1.5 font-semibold text-white">
      <Check size={18} className="text-[#5fd0d6]" aria-hidden />
      Incluído
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-[#8fa9bd]">
      <Minus size={18} aria-hidden />
      Não incluído
    </span>
  );
}

/** Comparação entre o painel aberto e o plano Gestor Público. */
export function Features() {
  return (
    <section
      id="funcionalidades"
      className="scroll-mt-20 bg-ink py-16 text-white lg:py-24"
    >
      <div className="ds-wrap grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div>
          <h2 className="text-[clamp(28px,3vw,38px)] leading-[1.12] font-semibold">
            O painel aberto mostra o cenário. O plano Gestor mostra o porquê.
          </h2>
          <p className="mt-5 max-w-[440px] text-[#c9dbe8]">
            Tudo o que está no painel público continua gratuito. A assinatura
            libera as análises completas e os relatórios para levar à reunião.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/cadastro?perfil=gestor"
              className="ds-btn ds-btn-amber"
            >
              Assinar o plano Gestor
            </Link>
            <Link href="/poder-publico" className="ds-btn ds-btn-on-dark">
              Ver o painel aberto
            </Link>
          </div>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-[#1d4258] bg-[#062a3d]">
          <table className="w-full min-w-[560px] text-left text-[15px]">
            <caption className="sr-only">
              O que está incluído no painel aberto e no plano Gestor Público
            </caption>
            <thead>
              <tr className="border-b border-[#1d4258] text-sm text-[#c9dbe8]">
                <th className="px-5 py-4 font-semibold">Recurso</th>
                <th className="px-5 py-4 font-semibold">Painel aberto</th>
                <th className="px-5 py-4 font-semibold text-white">
                  Plano Gestor
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.label}
                  className="border-b border-[#1d4258] last:border-0"
                >
                  <th className="px-5 py-3.5 font-normal">{row.label}</th>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <Mark on={row.open} />
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <Mark on />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
