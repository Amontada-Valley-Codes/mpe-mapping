"use client";
import type { PublicFilters } from "../../public-contracts";
import {
  inPeriod,
  int,
  money,
  pct,
  qualityHelp,
  qualitySummary,
} from "../../gestor-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import { Kpi, KpiSkeleton, Lead, Loadable, Panel } from "./ui";

const NOTES = [
  {
    t: "Valores são despesas pagas",
    d: "O Atlas soma o que a prefeitura efetivamente pagou, já sem os estornos. Empenho (a reserva do dinheiro) aparece só nas análises de execução.",
  },
  {
    t: "O porte é o cadastro atual",
    d: "ME, EPP e demais vêm do cadastro do CNPJ hoje, não da data do pagamento. Quando não é encontrado, aparece como “Porte não informado”.",
  },
  {
    t: "Dado ausente não vira zero",
    d: "Mês, ano ou município sem pagamentos publicados fica vazio nos gráficos, para não parecer que nada foi comprado.",
  },
  {
    t: "O ano corrente está incompleto",
    d: "Os números do ano em andamento crescem conforme a fonte publica novos meses.",
  },
];

/** Alerta acima deste % do valor sem porte conhecido. */
const LIMITE_SEM_PORTE = 5;

function formatValue(valor: number | string | null, unit?: "BRL" | "%") {
  if (typeof valor !== "number") return valor ?? "—";
  if (unit === "BRL") return money(valor);
  if (unit === "%") return pct(valor);
  return int(valor);
}

export function QualitySection({
  filters,
  scopeName,
}: {
  filters: PublicFilters;
  scopeName: string;
}) {
  const diagnostics = useGestorQuery("diagnostics", filters);
  const q = diagnostics.data ? qualitySummary(diagnostics.data) : null;
  const payments = q?.payments ?? null;
  const semPorte = q?.unknownSizePct ?? null;

  return (
    <>
      {q && payments === 0 && (
        <Lead>
          Não há pagamentos de {scopeName} {inPeriod(filters)} nesta base. Tente
          outro período ou município.
        </Lead>
      )}
      {q && payments != null && payments > 0 && (
        <Lead>
          {scopeName} {inPeriod(filters)}: {int(payments)} pagamentos analisados
          {q.paidValue != null && <>, somando {money(q.paidValue)}</>}.{" "}
          {semPorte != null &&
            (semPorte > LIMITE_SEM_PORTE
              ? `${pct(semPorte)} do valor foi para empresas sem porte conhecido: leia as participações de ME e EPP com cuidado.`
              : `Só ${pct(semPorte)} do valor está sem porte conhecido.`)}
        </Lead>
      )}

      <section aria-label="Resumo da qualidade" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {diagnostics.isPending ? (
          ["pagamentos", "sem porte", "meses carregados", "cadastros pendentes"].map((l) => (
            <KpiSkeleton key={l} label={l} />
          ))
        ) : q ? (
          <>
            <Kpi
              label="Pagamentos analisados"
              value={payments != null ? int(payments) : "—"}
              note={q.paidValue != null ? money(q.paidValue) : undefined}
            />
            <Kpi
              label="Valor sem porte conhecido"
              value={semPorte != null ? pct(semPorte) : "—"}
              note={
                semPorte != null && semPorte > LIMITE_SEM_PORTE
                  ? "Acima de 5%: participações podem estar distorcidas"
                  : "Abaixo de 5% do valor"
              }
            />
            <Kpi
              label="Meses carregados"
              value={q.monthsLoaded != null ? int(q.monthsLoaded) : "—"}
              note={
                q.monthsFailed
                  ? `${int(q.monthsFailed)} com falha na carga`
                  : q.monthsNoData
                    ? `${int(q.monthsNoData)} sem publicação da fonte`
                    : "Nenhuma falha de carga"
              }
            />
            <Kpi
              label="Cadastros pendentes"
              value={q.pendingCompanies != null ? int(q.pendingCompanies) : "—"}
              note="Fornecedores com porte ainda não consultado"
            />
          </>
        ) : null}
      </section>

      <Panel
        id="t-indicadores"
        title="Indicadores da base"
        description="Como a base está hoje, com a explicação em palavras simples"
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
                    <p className="text-[22px] font-extrabold tabular-nums">
                      {formatValue(row.valor, help.unit)}
                    </p>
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
