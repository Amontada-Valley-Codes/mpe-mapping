"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { OptionSelect } from "@/shared/components/OptionSelect";
import { PORTE, STATUS, dataBR, type Assinatura, type Cadastro } from "../demo";
import { useAdminData } from "../store";
import { AdminHeader, DemoOnly, Pill, td, th, wrap } from "./ui";

const CADASTROS: Cadastro[] = ["validado", "pendencia", "revisao"];
const ASSINATURAS: Assinatura[] = [
  "ativa",
  "pix",
  "recusado",
  "cancelada",
  "semplano",
];
const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function Companies() {
  const d = useAdminData();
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

  const termo = norm(q.trim());
  const digits = q.replace(/\D/g, "");
  const linhas = d.empresas
    .filter(
      (e) =>
        (!termo ||
          norm(`${e.nome} ${e.local}`).includes(termo) ||
          (digits.length >= 3 && e.cnpj.replace(/\D/g, "").includes(digits))) &&
        (!cad || e.cadastro === cad) &&
        (!ass || e.assinatura === ass),
    )
    .sort((a, b) => b.desde.getTime() - a.desde.getTime());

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
          role="search"
          className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px_220px] md:items-end"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="busca-empresa"
              className="text-[15px] font-semibold"
            >
              Buscar
            </label>
            <div className="flex min-h-12 items-center gap-2 rounded-[10px] border border-[#c9d5e0] bg-white px-3 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
              <Search size={18} aria-hidden className="text-[#3d5466]" />
              <input
                id="busca-empresa"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Nome, CNPJ ou município"
                className="min-w-0 flex-1 bg-transparent text-base outline-none"
              />
            </div>
          </div>
          <OptionSelect
            label="Cadastro"
            value={cad}
            onChange={setCad}
            options={[
              { value: "", label: "Todos" },
              ...CADASTROS.map((k) => ({ value: k, label: STATUS[k].txt })),
            ]}
          />
          <OptionSelect
            label="Assinatura"
            value={ass}
            onChange={setAss}
            options={[
              { value: "", label: "Todas" },
              ...ASSINATURAS.map((k) => ({ value: k, label: STATUS[k].txt })),
            ]}
          />
        </div>
        <p aria-live="polite" className="text-[15px] text-[#3d5466]">
          {linhas.length} {linhas.length === 1 ? "empresa" : "empresas"} nesta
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

        {linhas.length === 0 ? (
          <p className="py-6 text-center text-base text-[#3d5466]">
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
                    "Porte",
                    "Cadastro",
                    "Assinatura",
                    "Desde",
                  ].map((h) => (
                    <th key={h} scope="col" className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map((e) => (
                  <tr key={e.id}>
                    <th scope="row" className={`${td} text-left`}>
                      <span className="block font-bold">{e.nome}</span>
                      <span className="block text-sm font-normal text-[#3d5466] tabular-nums">
                        CNPJ {e.cnpj}
                      </span>
                    </th>
                    <td className={td}>{e.local}</td>
                    <td className={td}>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden
                          className="size-2.5 rounded-[3px]"
                          style={{ background: PORTE[e.porte].color }}
                        />
                        {e.porte === "Outros" ? "Demais" : e.porte}
                      </span>
                    </td>
                    <td className={td}>
                      <Pill s={e.cadastro} />
                    </td>
                    <td className={td}>
                      <Pill s={e.assinatura} />
                    </td>
                    <td className={`${td} tabular-nums`}>{dataBR(e.desde)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="flex flex-col lg:hidden">
              {linhas.map((e) => (
                <li
                  key={e.id}
                  className="flex flex-col gap-1.5 border-b border-[#eef2f6] py-3.5 last:border-b-0"
                >
                  <p className="font-bold">{e.nome}</p>
                  <p className="text-[15px] text-[#3d5466] tabular-nums">
                    CNPJ {e.cnpj} · {e.local} · {e.porte === "Outros" ? "Demais" : e.porte} · desde{" "}
                    {dataBR(e.desde)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm">
                      Cadastro <Pill s={e.cadastro} />
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sm">
                      Assinatura <Pill s={e.assinatura} />
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

export function AdminCompanies() {
  return (
    <DemoOnly title="Empresas">
      <Companies />
    </DemoOnly>
  );
}
