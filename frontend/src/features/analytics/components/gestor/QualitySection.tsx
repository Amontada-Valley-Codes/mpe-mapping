"use client";
import type { PublicFilters } from "../../public-contracts";
import {
  inPeriod,
  int,
  pct,
  qualityHelp,
  qualitySummary,
} from "../../gestor-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import { Kpi, KpiSkeleton, Lead, Loadable, Panel } from "./ui";

const NOTES = [
  {
    t: "Valores são despesas empenhadas",
    d: "Empenho é a reserva do dinheiro para pagar uma compra. Ele não garante que o pagamento já foi feito.",
  },
  {
    t: "O porte vem da fonte",
    d: "ME, EPP e demais seguem a classificação informada no TCE-CE. Quando ela falta, o item aparece como “Porte não informado”.",
  },
  {
    t: "Dado ausente não vira zero",
    d: "Mês, ano ou município sem registros fica vazio nos gráficos, para não parecer que nada foi comprado.",
  },
  {
    t: "O ano corrente está incompleto",
    d: "Os números do ano em andamento crescem conforme a fonte publica novos registros.",
  },
];

export function QualitySection({
  filters,
  scopeName,
}: {
  filters: PublicFilters;
  scopeName: string;
}) {
  const diagnostics = useGestorQuery("diagnostics", filters);
  const q = diagnostics.data ? qualitySummary(diagnostics.data) : null;
  const analyzed = q?.analyzed ?? null;
  const share = (n: number | null) =>
    analyzed && n != null ? ` (${pct((n / analyzed) * 100)})` : "";

  return (
    <>
      {q && analyzed === 0 && (
        <Lead>
          Não há itens de {scopeName} {inPeriod(filters)} nesta base. Tente outro
          período ou município.
        </Lead>
      )}
      {q && analyzed != null && analyzed > 0 && (
        <Lead>
          {scopeName} {inPeriod(filters)}: de {int(analyzed)} itens
          analisados, {int(q.noSize ?? 0)}
          {share(q.noSize)} não têm o porte da empresa.{" "}
          {!q.noValue && !q.noDate
            ? "Nenhum item está sem valor ou sem data."
            : `${int(q.noValue ?? 0)} estão sem valor e ${int(q.noDate ?? 0)} sem data.`}
        </Lead>
      )}

      <section aria-label="Resumo da qualidade" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {diagnostics.isPending ? (
          ["itens analisados", "sem porte", "sem valor", "sem data"].map((l) => (
            <KpiSkeleton key={l} label={l} />
          ))
        ) : q ? (
          <>
            <Kpi
              label="Itens analisados"
              value={analyzed != null ? int(analyzed) : "—"}
              note={q.original != null ? `de ${int(q.original)} recebidos da fonte` : undefined}
            />
            <Kpi label="Sem porte da empresa" value={int(q.noSize ?? 0)} note={share(q.noSize).replace(/[()]/g, "").trim() + (analyzed ? " dos itens" : "")} />
            <Kpi label="Sem valor" value={int(q.noValue ?? 0)} note="Ficam fora das somas" />
            <Kpi label="Sem data" value={int(q.noDate ?? 0)} note="Não entram no mês a mês" />
          </>
        ) : null}
      </section>

      <Panel
        id="t-indicadores"
        title="Indicadores da base"
        description="Como a fonte informa cada um, com a explicação em palavras simples"
      >
        <Loadable
          query={diagnostics}
          label="a qualidade dos dados"
          isEmpty={(d) => d.length === 0}
          height="h-72"
        >
          {(rows) => (
            <ul className="flex flex-col divide-y divide-[#eef2f6]">
              {rows.map((row) => {
                const help = qualityHelp(row.indicador);
                return (
                  <li key={row.indicador} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 py-4 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1 basis-[280px]">
                      <p className="text-[15px] font-semibold">{help.title}</p>
                      {help.text && (
                        <p className="mt-0.5 text-[15px] text-muted-foreground">{help.text}</p>
                      )}
                    </div>
                    <p className="text-[22px] font-extrabold tabular-nums">{int(row.valor)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Loadable>
      </Panel>

      <Panel id="t-antes" title="Antes de usar os números">
        <ul className="grid gap-4 md:grid-cols-2">
          {NOTES.map((n) => (
            <li key={n.t} className="rounded-xl bg-[#f6f9fb] p-4">
              <p className="text-[15px] font-bold">{n.t}</p>
              <p className="mt-1 text-[15px] text-muted-foreground">{n.d}</p>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
