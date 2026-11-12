"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Pagination,
  combina,
  SearchField,
  semAcento,
  usePaged,
} from "@/shared/components/ListControls";
import { brl, plural } from "../demo";
import { useAdminData, type Cobranca } from "../store";
import { AdminHeader, DemoOnly, FilterTabs, Pill, td, th, wrap } from "./ui";

type Aba = "todas" | Cobranca["situacao"];
const ABAS: { key: Aba; label: string }[] = [
  { key: "todas", label: "Todas" },
  { key: "ativa", label: "Ativas" },
  { key: "pix", label: "Aguardando Pix" },
  { key: "recusado", label: "Cartão recusado" },
  { key: "cancelada", label: "Canceladas" },
];
const PLANO = { empresa: "Atlas Essencial", gestor: "Gestor Público" } as const;

function Subscriptions() {
  const d = useAdminData();
  const params = useSearchParams();
  const [aba, setAba] = useState<Aba>(() => {
    const v = params.get("situacao") as Aba | null;
    return v && ABAS.some((a) => a.key === v) ? v : "todas";
  });
  const [q, setQ] = useState("");
  const atencao = d.cobrancas.filter(
    (c) => c.situacao === "pix" || c.situacao === "recusado",
  ).length;
  const planos = (["empresa", "gestor"] as const).map((p) => {
    const ativas = d.ativas.filter((c) => c.plano === p);
    return {
      key: p,
      nome: p === "empresa" ? "Atlas Essencial (Empresa)" : "Gestor Público",
      preco: p === "empresa" ? d.precoEmpresa : d.precoGestor,
      ativas: ativas.length,
      receita: ativas.reduce((s, c) => s + c.valor, 0),
    };
  });
  const termo = semAcento(q);
  const linhas = d.cobrancas.filter(
    (c) =>
      (aba === "todas" || c.situacao === aba) &&
      (!termo || combina(c.cliente, q)),
  );
  const paged = usePaged(linhas, 20, `${aba}|${q}`);

  return (
    <div className={wrap}>
      <AdminHeader title="Assinaturas">
        <strong>
          {plural(d.ativas.length, "assinatura ativa", "assinaturas ativas")}
        </strong>{" "}
        {d.ativas.length === 1 ? "soma" : "somam"}{" "}
        <strong>{brl(d.receita)} por mês</strong>.{" "}
        {atencao
          ? `${plural(atencao, "pagamento precisa", "pagamentos precisam")} de atenção.`
          : "Nenhum pagamento precisa de atenção."}
      </AdminHeader>

      <section aria-label="Planos" className="grid gap-4 md:grid-cols-2">
        {planos.map((p) => (
          <div
            key={p.key}
            className="flex flex-col gap-1 rounded-2xl border border-line bg-white p-5 md:p-6"
          >
            <p className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[17px] font-bold">{p.nome}</span>
              <span className="text-[15px] text-ink-3">{brl(p.preco)}/mês</span>
            </p>
            <p className="text-[30px] leading-tight font-extrabold tabular-nums">
              {p.ativas}{" "}
              <span className="text-base font-semibold text-ink-3">
                {p.ativas === 1 ? "ativa" : "ativas"}
              </span>
            </p>
            <p className="text-[15px] text-ink-3">{brl(p.receita)} por mês</p>
          </div>
        ))}
      </section>

      <section
        aria-labelledby="t-cob"
        className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-7"
      >
        <div>
          <h2 id="t-cob" className="text-xl font-bold">
            Cobranças
          </h2>
          <p className="mt-0.5 text-[15px] text-ink-3">
            Filtre pela situação do pagamento
          </p>
        </div>
        <SearchField
          id="busca-cobranca"
          value={q}
          onChange={setQ}
          placeholder="Nome do cliente"
        />
        <FilterTabs<Aba>
          label="Filtrar por situação"
          value={aba}
          onChange={setAba}
          tabs={ABAS.map((a) => ({
            ...a,
            count:
              a.key === "todas"
                ? d.cobrancas.length
                : d.cobrancas.filter((c) => c.situacao === a.key).length,
          }))}
        />

        {linhas.length === 0 ? (
          <p className="py-6 text-center text-base text-ink-3">
            Nenhuma cobrança com esse filtro.
          </p>
        ) : (
          <>
            <table className="hidden w-full border-collapse text-[15px] lg:table">
              <thead>
                <tr>
                  {[
                    "Cliente",
                    "Plano",
                    "Valor",
                    "Pagamento",
                    "Próxima cobrança",
                    "Situação",
                  ].map((h) => (
                    <th key={h} scope="col" className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paged.items.map((c) => (
                  <tr key={c.id}>
                    <th scope="row" className={`${td} text-left font-bold`}>
                      {c.cliente}
                    </th>
                    <td className={td}>{PLANO[c.plano]}</td>
                    <td className={`${td} tabular-nums`}>{brl(c.valor)}</td>
                    <td className={td}>{c.forma}</td>
                    <td className={`${td} tabular-nums`}>{c.prox}</td>
                    <td className={td}>
                      <Pill s={c.situacao} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="flex flex-col lg:hidden">
              {paged.items.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-col gap-1.5 border-b border-line-soft py-3.5 last:border-b-0"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-bold">{c.cliente}</p>
                    <Pill s={c.situacao} />
                  </div>
                  <p className="text-[15px] text-ink-3">
                    {PLANO[c.plano]} · {brl(c.valor)} · {c.forma}
                  </p>
                  <p className="text-[15px] text-ink-3">
                    Próxima cobrança: {c.prox}
                  </p>
                </li>
              ))}
            </ul>
            <Pagination paged={paged} label="cobranças" />
          </>
        )}
        <p className="text-sm text-ink-3">
          Pagamentos desta fase são demonstrativos, sem cobrança real.
        </p>
      </section>
    </div>
  );
}

export function AdminSubscriptions() {
  return (
    <DemoOnly title="Assinaturas">
      <Subscriptions />
    </DemoOnly>
  );
}
