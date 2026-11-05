"use client";
import type { PublicFilters } from "../../public-contracts";
import {
  inPeriod,
  int,
  money,
  pct,
  qualityHelp,
  qualitySummary,
  qualityValue,
} from "../../gestor-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import { Kpi, KpiSkeleton, Lead, Loadable, Panel } from "./ui";
import { AlertasPanel } from "./MaisPaineis";

const NOTES = [
  {
    t: "Valores são pagamentos feitos",
    d: "Contam o que a prefeitura efetivamente pagou a empresas (CNPJ). Estornos ficam de fora e a Câmara não entra.",
  },
  {
    t: "O porte é o do cadastro atual",
    d: "ME, EPP e demais seguem o cadastro atual da empresa (OpenCNPJ), não o porte na data do pagamento. Sem consulta, aparece “Porte não informado”.",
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
  const analyzed = q?.payments ?? null;

  return (
    <>
      {q && analyzed === 0 && (
        <Lead>
          Não há pagamentos de {scopeName} {inPeriod(filters)} nesta base. Tente
          outro período ou município.
        </Lead>
      )}
      {q && analyzed != null && analyzed > 0 && (
        <Lead>
          {scopeName} {inPeriod(filters)}: {int(analyzed)} pagamentos
          analisados.
          {q.unknownSizePct != null &&
            ` ${pct(q.unknownSizePct)} do valor pago foi para fornecedores sem porte conhecido.`}
        </Lead>
      )}

      <section aria-label="Resumo da qualidade" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {diagnostics.isPending ? (
          ["pagamentos analisados", "valor sem porte", "meses carregados", "cadastros pendentes"].map((l) => (
            <KpiSkeleton key={l} label={l} />
          ))
        ) : q ? (
          <>
            <Kpi
              label="Pagamentos analisados"
              value={analyzed != null ? int(analyzed) : "—"}
              note={q.paidValue != null ? `${money(q.paidValue)} pagos` : undefined}
            />
            <Kpi label="Valor sem porte" value={q.unknownSizePct != null ? pct(q.unknownSizePct) : "Sem dado"} note="Do valor pago, sem porte no cadastro" />
            <Kpi
              label="Meses carregados"
              value={q.monthsLoaded != null ? int(q.monthsLoaded) : "Sem dado"}
              note={`${q.monthsNoData != null ? int(q.monthsNoData) : "?"} sem dados · ${q.monthsFailed != null ? int(q.monthsFailed) : "?"} com falha`}
            />
            <Kpi label="Cadastros pendentes" value={q.pendingCompanies != null ? int(q.pendingCompanies) : "Sem dado"} note="Empresas sem resposta do OpenCNPJ" />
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
            <ul className="flex flex-col divide-y divide-line-soft">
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
                    <p className="text-[22px] font-extrabold tabular-nums">{qualityValue(row)}</p>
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
            <li key={n.t} className="rounded-xl bg-surface p-4">
              <p className="text-[15px] font-bold">{n.t}</p>
              <p className="mt-1 text-[15px] text-muted-foreground">{n.d}</p>
            </li>
          ))}
        </ul>
      </Panel>
      <AlertasPanel filters={filters} />
    </>
  );
}
