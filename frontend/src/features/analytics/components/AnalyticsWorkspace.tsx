"use client";
import { LiveAnalytics } from "./LiveAnalytics";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChartAreaInteractive } from "./chart-area-interactive";
import { Download, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { getContracts, getPublicContracts } from "../api";
import { aggregateContracts, filterContracts } from "../lib";
import { PageHeader } from "@/shared/layouts/PageHeader";
import { Feedback, PageSkeleton } from "@/shared/components/Feedback";
import { Button } from "@/shared/ui/button";
import { currency } from "@/shared/config/product";
import { env } from "@/shared/config/env";
import { ContractTable } from "./ContractTable";
export function DemoAnalyticsWorkspace({
  mode = "overview",
  publicView = false,
}: {
  mode?: "overview" | "contracts" | "territory";
  publicView?: boolean;
}) {
  const query = useQuery({
    queryKey: [publicView ? "public-contracts" : "contracts"],
    queryFn: publicView ? getPublicContracts : getContracts,
  });
  const [year, setYear] = useState("2026");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [size, setSize] = useState("");
  if (query.isPending) return <PageSkeleton />;
  if (query.isError)
    return (
      <Feedback
        error
        title="Não foi possível carregar a análise"
        description="A fonte de dados pode estar indisponível. Tente novamente em instantes."
        retry={() => void query.refetch()}
      />
    );
  const data = filterContracts(query.data, { year, state, city, size });
  const a = aggregateContracts(data);
  const exportData = () => {
    const lines = [
      ["Processo", "Ano", "Município", "UF", "Porte", "Categoria", "Valor"],
      ...data.map((r) => [
        r.id,
        r.year,
        r.city,
        r.state,
        r.size,
        r.category,
        r.value,
      ]),
    ];
    const csv =
      "\uFEFF" +
      lines
        .map((row) =>
          row.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(";"),
        )
        .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `atlas-contratacoes-${year}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const title = publicView
    ? "Uma leitura do mercado público."
    : mode === "contracts"
      ? "Por trás de cada contratação."
      : mode === "territory"
        ? "Onde os dados se encontram."
        : "Uma perspectiva mais ampla.";
  return (
    <>
      <PageHeader
        title={title}
        description={
          publicView
            ? "Explore dados agregados de contratações. Uma perspectiva pública, independente das áreas autenticadas."
            : mode === "territory"
              ? "Descubra como as contratações se distribuem entre as localidades da base."
              : "Perguntas claras. Dados conectados. Encontre contexto para sua próxima decisão."
        }
        actions={
          <Button
            variant="outline"
            className="h-10"
            onClick={exportData}
            disabled={!data.length}
          >
            <Download size={14} />
            Exportar recorte
          </Button>
        }
      />
      <div className="analytics-filters">
        <span className="editorial-label whitespace-nowrap">
          RECORTE DE ANÁLISE
        </span>
        <label>
          Ano
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            {[...new Set(query.data.map((r) => r.year))]
              .sort((a, b) => b - a)
              .map((y) => (
                <option key={y}>{y}</option>
              ))}
          </select>
        </label>
        <label>
          Estado
          <select
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setCity("");
            }}
          >
            <option value="">Todos</option>
            {[...new Set(query.data.map((r) => r.state))].sort().map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Município
          <select value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">Todos</option>
            {[
              ...new Set(
                query.data
                  .filter((r) => !state || r.state === state)
                  .map((r) => r.city),
              ),
            ]
              .sort()
              .map((c) => (
                <option key={c}>{c}</option>
              ))}
          </select>
        </label>
        <label>
          Porte
          <select value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="">Todos</option>
            {["ME", "EPP", "Outros"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {env.USE_MOCK_AUTH && publicView && (
        <p className="mb-6 text-xs text-blue-600">
          Dados demonstrativos · Valores fictícios para apresentação da
          plataforma.
        </p>
      )}
      {!data.length ? (
        <Feedback
          title="Sem dados para este recorte"
          description="Altere o ano, a localidade ou o porte para explorar outra perspectiva."
          retry={() => {
            setState("");
            setCity("");
            setSize("");
          }}
        />
      ) : (
        <>
          <section className="analytics-overview">
            <div className="analytics-total">
              <p className="editorial-label">01 / DIMENSÃO DO MERCADO</p>
              <h2>Quanto foi contratado?</h2>
              <strong>{currency(a.total)}</strong>
              <p>Valor total no recorte selecionado · {year}</p>
              <div className="analytics-inline-stats">
                <span>
                  <b>{data.length}</b>contratações
                </span>
                <span>
                  <b>{a.cities.length}</b>municípios
                </span>
                <span>
                  <b>{a.items}</b>itens
                </span>
              </div>
            </div>
            <div className="analytics-evolution">
              <p className="editorial-label">DISTRIBUIÇÃO MENSAL · R$</p>
              <ChartAreaInteractive
                data={a.monthly}
                chartId={publicView ? "publicFill" : "atlasFill"}
              />
              <p className="text-[10px] text-slate-400">
                Meses sem registros aparecem com valor zero na base consultada.
              </p>
            </div>
          </section>
          {mode === "contracts" ? (
            <ContractTable data={data} />
          ) : (
            <div className="analytics-lower">
              <section>
                <p className="editorial-label">02 / PARTICIPAÇÃO EMPRESARIAL</p>
                <h2 className="mb-6 mt-3 text-xl font-medium">
                  Quem participa desse mercado?
                </h2>
                <div
                  className="size-composition"
                  aria-label="Participação por valor contratado"
                >
                  {a.bySize.map((s, i) => (
                    <div
                      key={s.name}
                      style={{
                        width: `${(s.value / a.total) * 100}%`,
                        background: ["#1677ff", "#3ba5a4", "#9cadc1"][i],
                      }}
                      title={`${s.name}: ${currency(s.value)}`}
                    />
                  ))}
                </div>
                <div className="mt-7 grid grid-cols-3 gap-3">
                  {a.bySize.map((s, i) => (
                    <div key={s.name} className="border-l pl-4">
                      <p className="flex items-center gap-2 text-xs text-slate-500">
                        <span
                          className="size-2"
                          style={{
                            background: ["#1677ff", "#3ba5a4", "#9cadc1"][i],
                          }}
                        />
                        {s.name}
                      </p>
                      <strong className="my-3 block text-3xl font-medium tracking-tight">
                        {((s.value / a.total) * 100)
                          .toFixed(1)
                          .replace(".", ",")}
                        %
                      </strong>
                      <p className="text-[10px] text-slate-400">
                        {s.count} contratações
                      </p>
                      <p className="mt-2 text-xs">{currency(s.value)}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-7 text-xs leading-6 text-slate-400">
                  Participação calculada sobre o valor total contratado no
                  recorte. Classificações: ME, EPP e Outros.
                </p>
                <div className="mt-10 border-t pt-7">
                  <p className="editorial-label">ONDE ESTÁ O MAIOR VOLUME?</p>
                  <div className="mt-5 space-y-5">
                    {a.categories.map((c) => (
                      <div key={c.name}>
                        <div className="mb-2 flex justify-between gap-2 text-xs">
                          <span>{c.name}</span>
                          <span className="text-slate-500">
                            {currency(c.value)}
                          </span>
                        </div>
                        <div className="h-1 bg-slate-100">
                          <div
                            className="h-full bg-blue-500"
                            style={{
                              width: `${(c.value / a.categories[0].value) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
              <section className="territory-ranking">
                <p className="editorial-label">03 / LEITURA TERRITORIAL</p>
                <h2 className="mb-5 mt-3 text-xl font-medium">
                  Onde se concentram as contratações?
                </h2>
                <div>
                  {a.cities.map((c, i) => (
                    <button
                      key={c.name}
                      onClick={() => {
                        setState(c.state);
                        setCity(c.name);
                      }}
                      className="territory-row"
                      aria-label={`Filtrar ${c.name}`}
                    >
                      <span className="font-mono text-[10px] text-slate-400">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="flex-1">
                        <strong>
                          {c.name}
                          <small>{c.state}</small>
                        </strong>
                        <span className="mt-2 block h-1 bg-slate-100">
                          <span
                            className="block h-full bg-blue-400"
                            style={{
                              width: `${(c.value / a.cities[0].value) * 100}%`,
                            }}
                          />
                        </span>
                      </span>
                      <span className="text-xs">
                        {currency(c.value)}
                        <small className="mt-1 block text-right text-[10px] text-slate-400">
                          {c.count} processos
                        </small>
                      </span>
                      <ArrowUpRight size={14} className="text-slate-400" />
                    </button>
                  ))}
                </div>
                <p className="mt-5 text-[10px] leading-5 text-slate-400">
                  Selecione uma localidade para aprofundar o recorte. A
                  cobertura exibida corresponde à base disponível.
                </p>
                {!publicView && (
                  <Link className="text-link mt-5" href="/gestor/territorio">
                    Explorar municípios
                    <ArrowUpRight size={14} />
                  </Link>
                )}
              </section>
            </div>
          )}
          {mode === "territory" && (
            <div className="mt-8">
              <ContractTable data={data} />
            </div>
          )}
        </>
      )}
    </>
  );
}

export function AnalyticsWorkspace(
  props: React.ComponentProps<typeof DemoAnalyticsWorkspace>,
) {
  return <LiveAnalytics {...props} />;
}
