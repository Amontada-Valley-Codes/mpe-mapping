"use client";
import type { MonthlyRecord, ParticipationRecord } from "../contracts";
import { ChartAreaInteractive } from "./chart-area-interactive";
import { Feedback } from "@/shared/components/Feedback";
import { currency } from "@/shared/config/product";
const colors = ["#1677ff", "#3ba5a4", "#9cadc1"];
const number = (value: number) => value.toLocaleString("pt-BR");
const percent = (value: number) =>
  value.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
export function EmptyAnalysis() {
  return (
    <Feedback
      title="Sem dados para este recorte"
      description="Escolha outro ano ou município para consultar a base disponível."
    />
  );
}
export function MonthlyAnalysis({
  rows,
  year,
  period,
}: {
  rows: MonthlyRecord[];
  year: number;
  period?: string;
}) {
  if (!rows.length) return <EmptyAnalysis />;
  const ordered = [...rows].sort((a, b) => a.mes.localeCompare(b.mes));
  return (
    <section className="analytics-overview">
      <div className="analytics-total">
        <p className="editorial-label">01 / DIMENSÃO DO MERCADO</p>
        <h2>Quanto foi contratado?</h2>
        <strong>
          {currency(rows.reduce((sum, row) => sum + row.valor_total, 0))}
        </strong>
        <p>Soma dos valores mensais informados pela fonte · {period ?? year}</p>
        <div className="analytics-inline-stats">
          <span>
            <b>{rows.length}</b>meses com dados
          </span>
          <span>
            <b>
              {number(rows.reduce((sum, row) => sum + row.quantidade_itens, 0))}
            </b>
            itens informados
          </span>
        </div>
      </div>
      <div className="analytics-evolution">
        <p className="editorial-label">DISTRIBUIÇÃO MENSAL · R$</p>
        <ChartAreaInteractive
          chartId="liveMonthly"
          data={ordered.map((row) => ({
            month: row.mes,
            value: row.valor_total,
          }))}
        />
        <p className="text-xs leading-6 text-slate-500">
          São exibidos somente os meses retornados pela fonte. Períodos ausentes
          não são tratados como valor zero.
        </p>
      </div>
    </section>
  );
}
export function ParticipationAnalysis({
  rows,
}: {
  rows: ParticipationRecord[];
}) {
  if (!rows.length) return <EmptyAnalysis />;
  return (
    <section>
      <p className="editorial-label">02 / PARTICIPAÇÃO EMPRESARIAL</p>
      <h2 className="my-4 text-xl font-medium">
        Quem participa desse mercado?
      </h2>
      <div
        className="size-composition"
        aria-label="Participação por valor contratado"
      >
        {rows.map((row, index) => (
          <div
            key={row.tipo_empresa}
            title={row.tipo_empresa + ": " + percent(row.percentual_financeiro)}
            style={{
              width: Math.min(100, row.percentual_financeiro) + "%",
              background: colors[index % colors.length],
            }}
          />
        ))}
      </div>
      <div className="mt-6 space-y-5">
        {rows.map((row, index) => (
          <div
            key={row.tipo_empresa}
            className="flex flex-wrap items-center justify-between gap-3 border-b pb-5"
          >
            <span className="flex items-center gap-2 text-sm">
              <i
                className="size-2"
                style={{ background: colors[index % colors.length] }}
              />
              {row.tipo_empresa}
            </span>
            <div className="text-right">
              <strong className="text-2xl font-medium">
                {percent(row.percentual_financeiro)}
              </strong>
              <p className="mt-1 text-xs text-slate-500">
                {currency(row.valor_total)}
              </p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs leading-6 text-slate-500">
        Classificações preservadas conforme a fonte. ME e EPP são apresentadas
        em conjunto como MPE; não há separação disponível neste recorte.
      </p>
    </section>
  );
}
