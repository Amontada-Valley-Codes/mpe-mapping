"use client";
import { money, pct } from "../gestor-contracts";
import type { ElementoDespesa } from "../natureza";

/** Os 7 elementos de despesa em tabela larga: barra, valor e percentual. */
export function ElementList({ rows }: { rows: ElementoDespesa[] }) {
  const max = Math.max(...rows.map((r) => r.valor), 1);
  return (
    <div className="overflow-x-auto rounded-[18px] border border-line bg-[#f8fafc] px-6">
      <table className="w-full min-w-[640px] border-collapse text-left">
        <caption className="sr-only">
          Os 7 elementos de despesa, do maior para o menor
        </caption>
        <thead>
          <tr className="border-b border-line text-sm text-[#3d5466]">
            <th scope="col" className="py-3.5 pr-5 font-semibold">
              Elemento de despesa
            </th>
            <th scope="col" className="w-[40%] py-3.5 pr-5 font-semibold">
              Parte do total
            </th>
            <th scope="col" className="py-3.5 pr-5 text-right font-semibold">
              Valor
            </th>
            <th scope="col" className="py-3.5 text-right font-semibold">
              %
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.codigo} className="border-b border-[#eef2f6] last:border-0">
              <th scope="row" className="py-3.5 pr-5 text-base font-semibold">
                {r.nome}
              </th>
              <td className="py-3.5 pr-5">
                <span className="block h-3 rounded bg-[#e6ecf2]">
                  {r.valor > 0 ? (
                    <span
                      className="block h-full min-w-[3px] rounded"
                      style={{
                        width: `${(r.valor / max) * 100}%`,
                        background: i === 0 ? "#001e2d" : "#1677ff",
                      }}
                    />
                  ) : (
                    <span className="block h-full rounded border border-dashed border-[#a9b8c6]" />
                  )}
                </span>
              </td>
              <td className="py-3.5 pr-5 text-right font-bold whitespace-nowrap tabular-nums">
                {money(r.valor)}
              </td>
              <td className="py-3.5 text-right text-[15px] whitespace-nowrap text-[#3d5466] tabular-nums">
                {pct(r.percentual)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
