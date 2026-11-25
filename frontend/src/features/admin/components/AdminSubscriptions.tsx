"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Pagination,
  SearchField,
  paginaRemota,
  useAtrasado,
  usePaginaRemota,
} from "@/shared/components/ListControls";
import { brl, plural } from "../demo";
import { useAssinaturas } from "../hooks";
import type { Cobranca } from "../store";
import { AdminHeader, FilterTabs, Pill, td, th, wrap } from "./ui";

type Aba = "todas" | Cobranca["situacao"];
const ABAS: { key: Aba; label: string }[] = [
  { key: "todas", label: "Todas" },
  { key: "ativa", label: "Ativas" },
  { key: "pendente", label: "Aguardando pagamento" },
  { key: "pix", label: "Aguardando Pix" },
  { key: "recusado", label: "Cartão recusado" },
  { key: "cancelada", label: "Canceladas" },
];
const PLANO = { empresa: "Atlas Essencial", gestor: "Gestor Público" } as const;

/** Assinaturas: dados reais da API ou de exemplo, conforme o modo (ver hooks.ts). */
export function AdminSubscriptions() {
  const params = useSearchParams();
  const [aba, setAba] = useState<Aba>(() => {
    const v = params.get("situacao") as Aba | null;
    return v && ABAS.some((a) => a.key === v) ? v : "todas";
  });
  const [q, setQ] = useState("");
  const busca = useAtrasado(q);
  // Só a página da tela vem do servidor; busca ou aba nova volta para a primeira.
  const pagina = usePaginaRemota(`${aba}|${busca}`);
  const {
    itens,
    total,
    carregando,
    erro,
    porSituacao,
    ativasPorPlano,
    precos,
    ficticio,
  } = useAssinaturas(
    { busca, situacao: aba === "todas" ? "" : aba },
    pagina,
  );
  const paged = paginaRemota(pagina, itens, total);
  // Resumo e abas contam a base inteira (não só a página).
  const nAtivas = ativasPorPlano.empresa.quantidade + ativasPorPlano.gestor.quantidade;
  const receita = ativasPorPlano.empresa.receita + ativasPorPlano.gestor.receita;
  const atencao =
    (porSituacao.pix ?? 0) + (porSituacao.pendente ?? 0) + (porSituacao.recusado ?? 0);
  const planos = (["empresa", "gestor"] as const).map((p) => {
    return {
      key: p,
      nome: p === "empresa" ? "Atlas Essencial (Empresa)" : "Gestor Público",
      preco: precos[p],
      ativas: ativasPorPlano[p].quantidade,
      receita: ativasPorPlano[p].receita,
    };
  });

  return (
    <div className={wrap}>
      <AdminHeader title="Assinaturas">
        <strong>
          {plural(nAtivas, "assinatura ativa", "assinaturas ativas")}
        </strong>{" "}
        {nAtivas === 1 ? "soma" : "somam"}{" "}
        <strong>{brl(receita)} por mês</strong>.{" "}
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
            count: porSituacao[a.key] ?? 0,
          })).filter(
            // Sem cobranças numa situação, a aba some (exceto Todas, Ativas e a escolhida).
            (a) =>
              a.key === "todas" || a.key === "ativa" || a.key === aba || a.count > 0,
          )}
        />

        {erro ? (
          <p role="alert" className="py-6 text-center text-base text-danger">
            {erro}
          </p>
        ) : carregando ? (
          <p role="status" className="py-6 text-center text-base text-ink-3">
            Carregando as assinaturas…
          </p>
        ) : total === 0 ? (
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
        {ficticio ? (
          <p className="text-sm text-ink-3">
            Dados de exemplo, sem cobrança real.
          </p>
        ) : (
          <p className="text-sm text-ink-3">
            Valores por mês (no plano anual, o equivalente mensal). Cartão,
            recibos e reembolsos ficam no painel do Stripe.
          </p>
        )}
      </section>
    </div>
  );
}
