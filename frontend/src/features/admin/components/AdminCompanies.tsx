"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { OptionSelect } from "@/shared/components/OptionSelect";
import {
  Pagination,
  SearchField,
  paginaRemota,
  useAtrasado,
  usePaginaRemota,
} from "@/shared/components/ListControls";
import { PORTE, STATUS, dataBR, type Assinatura, type Cadastro } from "../demo";
import { useEmpresas } from "../hooks";
import { AdminHeader, Pill, td, th, wrap } from "./ui";

const CADASTROS: Cadastro[] = [
  "validado",
  "pendencia",
  "revisao",
  "rejeitado",
  "bloqueado",
];
const ASSINATURAS: Assinatura[] = [
  "ativa",
  "pix",
  "recusado",
  "cancelada",
  "semplano",
];

/** Empresas cadastradas: dados reais da API ou de exemplo, conforme o modo (ver hooks.ts). */
export function AdminCompanies() {
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [cad, setCad] = useState(() => {
    const v = params.get("cadastro") ?? "";
    return (CADASTROS as string[]).includes(v) ? v : "";
  });
  const [ass, setAss] = useState(() => {
    const v = params.get("assinatura") ?? "";
    return (ASSINATURAS as string[]).includes(v) ? v : "";
  });

  const busca = useAtrasado(q);
  const filtro = {
    busca,
    cadastro: cad as Cadastro | "",
    assinatura: ass as Assinatura | "",
  };
  // Só a página da tela vem do servidor; busca ou filtro novo volta para a primeira.
  const pagina = usePaginaRemota(`${busca}|${cad}|${ass}`);
  const { itens, total, carregando, erro } = useEmpresas(filtro, pagina);
  const paged = paginaRemota(pagina, itens, total);
  // Porte e assinatura só existem nos dados de exemplo; sem eles, a coluna e o filtro somem.
  const temPorte = itens.some((e) => e.porte);
  const temAssinatura = itens.some((e) => e.assinatura) || !!ass;

  return (
    <div className={wrap}>
      <AdminHeader title="Empresas">
        Todas as empresas cadastradas, com a situação do cadastro e da
        assinatura.
      </AdminHeader>

      <section
        aria-labelledby="t-lista"
        className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-7"
      >
        <h2 id="t-lista" className="sr-only">
          Lista de empresas
        </h2>
        <div
          className={`grid gap-3 md:items-end ${temAssinatura ? "md:grid-cols-[minmax(0,1fr)_200px_220px]" : "md:grid-cols-[minmax(0,1fr)_200px]"}`}
        >
          <SearchField
            id="busca-empresa"
            value={q}
            onChange={setQ}
            placeholder="Nome, CNPJ ou município"
          />
          <OptionSelect
            label="Cadastro"
            value={cad}
            onChange={setCad}
            options={[
              { value: "", label: "Todos" },
              ...CADASTROS.map((k) => ({ value: k, label: STATUS[k].txt })),
            ]}
          />
          {temAssinatura && (
            <OptionSelect
              label="Assinatura"
              value={ass}
              onChange={setAss}
              options={[
                { value: "", label: "Todas" },
                ...ASSINATURAS.map((k) => ({ value: k, label: STATUS[k].txt })),
              ]}
            />
          )}
        </div>
        <p aria-live="polite" className="text-[15px] text-ink-3">
          {total.toLocaleString("pt-BR")} {total === 1 ? "empresa" : "empresas"} nesta
          lista
          {(q || cad || ass) && (
            <>
              {" · "}
              <button
                type="button"
                className="font-bold text-ink underline underline-offset-4"
                onClick={() => {
                  setQ("");
                  setCad("");
                  setAss("");
                }}
              >
                Limpar filtros
              </button>
            </>
          )}
        </p>

        {erro ? (
          <p role="alert" className="py-6 text-center text-base text-danger">
            {erro}
          </p>
        ) : carregando ? (
          <p role="status" className="py-6 text-center text-base text-ink-3">
            Carregando as empresas…
          </p>
        ) : total === 0 ? (
          <p className="py-6 text-center text-base text-ink-3">
            Nenhuma empresa com esses filtros.
          </p>
        ) : (
          <>
            <table className="hidden w-full border-collapse text-[15px] lg:table">
              <thead>
                <tr>
                  {[
                    "Empresa",
                    "Município",
                    ...(temPorte ? ["Porte"] : []),
                    "Cadastro",
                    ...(temAssinatura ? ["Assinatura"] : []),
                    "Desde",
                  ].map((h) => (
                    <th key={h} scope="col" className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paged.items.map((e) => (
                  <tr key={e.id}>
                    <th scope="row" className={`${td} text-left`}>
                      <span className="block font-bold">{e.nome}</span>
                      <span className="block text-sm font-normal text-ink-3 tabular-nums">
                        CNPJ {e.cnpj}
                      </span>
                    </th>
                    <td className={td}>{e.local}</td>
                    {temPorte && (
                      <td className={td}>
                        {e.porte ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              aria-hidden
                              className="size-2.5 rounded-[3px]"
                              style={{ background: PORTE[e.porte].color }}
                            />
                            {e.porte === "Outros" ? "Demais" : e.porte}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    )}
                    <td className={td}>
                      <Pill s={e.cadastro} />
                    </td>
                    {temAssinatura && (
                      <td className={td}>
                        {e.assinatura ? <Pill s={e.assinatura} /> : "—"}
                      </td>
                    )}
                    <td className={`${td} tabular-nums`}>{dataBR(e.desde)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="flex flex-col lg:hidden">
              {paged.items.map((e) => (
                <li
                  key={e.id}
                  className="flex flex-col gap-1.5 border-b border-line-soft py-3.5 last:border-b-0"
                >
                  <p className="font-bold">{e.nome}</p>
                  <p className="text-[15px] text-ink-3 tabular-nums">
                    CNPJ {e.cnpj} · {e.local}
                    {e.porte &&
                      ` · ${e.porte === "Outros" ? "Demais" : e.porte}`}{" "}
                    · desde {dataBR(e.desde)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm">
                      Cadastro <Pill s={e.cadastro} />
                    </span>
                    {e.assinatura && (
                      <span className="inline-flex items-center gap-1.5 text-sm">
                        Assinatura <Pill s={e.assinatura} />
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <Pagination paged={paged} label="empresas" />
          </>
        )}
      </section>
    </div>
  );
}
