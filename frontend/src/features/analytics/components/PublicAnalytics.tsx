"use client";
import { usePrices } from "@/features/planos/hooks";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ChartNoAxesCombined,
  ClipboardCheck,
  Download,
  FileText,
  GitCompareArrows,
  LockKeyhole,
  Receipt,
  Truck,
} from "lucide-react";
import type { GestorAccess } from "@/features/billing/gestor-access";
import { PremiumPrompt } from "@/features/billing/components/PremiumPrompt";
import { currency } from "@/shared/config/product";
import {
  getPublicLocalShare,
  getPublicNature,
  getPublicPurchases,
  getPublicYearTotals,
  getPublicYears,
} from "../api/public";
import { ScopeHelp, ScopeNote } from "./ScopeNote";
import { ElementList } from "./ElementList";
import { DataUpdateBadge } from "./DataUpdateBadge";
import { getMunicipalities, type ApiResult } from "../api/live";
import { usePublicAnalytics } from "../hooks/usePublicAnalytics";
import type { PublicFilters, SizeRecord } from "../public-contracts";
import { sizeMeta, sizeUnknown, sortSizes } from "../sizes";
import { SizeUnknownNote } from "./SizeUnknownNote";
import {
  int,
  money,
  pct,
  sameName,
  sizeShares,
  yearLabel,
} from "../gestor-contracts";
import { MunicipalitySelect } from "./MunicipalitySelect";
import { DataCoverageNote, NoDataYet } from "./DataCoverageNote";
import { YearSelect } from "./gestor/YearSelect";
import { lastFullYear } from "./GestorFiltersContext";
import { defaultYear } from "../default-year";
import { Lead, Loadable, Meter, Panel } from "./gestor/ui";
import { PublicExport } from "./PublicExport";

// O que o plano Gestor Público acrescenta a esta página.
const LOCKED = [
  {
    icon: ChartNoAxesCombined,
    title: "Evolução no tempo",
    text: "Valores mês a mês e a participação de ME e de EPP ano a ano.",
  },
  {
    icon: Truck,
    title: "Origem dos fornecedores",
    text: "De onde são as empresas que vendem para o município.",
  },
  {
    icon: Receipt,
    title: "Natureza das despesas",
    text: "Em que o dinheiro é gasto, por natureza da despesa.",
  },
  {
    icon: GitCompareArrows,
    title: "Comparação entre municípios",
    text: "Até quatro municípios lado a lado, no mesmo período.",
  },
  {
    icon: ClipboardCheck,
    title: "Qualidade dos dados",
    text: "Quanto da base tem porte, origem e natureza informados.",
  },
  {
    icon: FileText,
    title: "Relatórios em PDF e CSV",
    text: "Baixe as análises para apresentar ou trabalhar na planilha.",
  },
];


async function unwrap<T>(r: Promise<ApiResult<T>>) {
  const v = await r;
  if (!v.ok) throw new Error(v.message);
  return v.data;
}
const opts = {
  staleTime: 120_000,
  retry: false,
  refetchOnWindowFocus: false,
} as const;

/** Linhas de barras de 0 a 100% (valor ou empresas por porte). */
function PorteBars({
  rows,
  format,
}: {
  rows: { label: string; value: number; share: number }[];
  format: (v: number) => string;
}) {
  return (
    <ul className="flex flex-col gap-4">
      {rows.map((r) => {
        const meta = sizeMeta(r.label);
        return (
          <li key={r.label} className="flex flex-col gap-1.5">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px]">
              <span className="font-semibold">{meta.label}</span>
              <span className="tabular-nums">
                <strong>{format(r.value)}</strong>{" "}
                <span className="text-muted-foreground">· {pct(r.share)}</span>
              </span>
            </p>
            <Meter value={r.share} color={meta.color} height="h-4" />
          </li>
        );
      })}
    </ul>
  );
}

function SummaryCard({
  title,
  big,
  note,
  dark = false,
  meter,
}: {
  title: React.ReactNode;
  big: string;
  note: React.ReactNode;
  dark?: boolean;
  meter?: { value: number; color: string };
}) {
  return (
    <article
      className={`flex min-w-0 flex-col gap-2 rounded-2xl p-4 sm:p-6 ${dark ? "col-span-2 bg-ink text-white md:col-span-1" : "border border-line bg-white"}`}
    >
      <h2
        className={`flex items-center gap-1.5 text-[15px] font-semibold ${dark ? "text-on-dark" : "text-muted-foreground"}`}
      >
        {title}
      </h2>
      <p className="text-[32px] leading-none font-extrabold sm:text-[40px] tracking-[-0.02em] tabular-nums">
        {big}
      </p>
      {meter && (
        <Meter value={meter.value} color={meter.color} height="h-2.5" />
      )}
      <div
        className={`text-sm ${dark ? "text-on-dark" : "text-muted-foreground"}`}
      >
        {note}
      </div>
    </article>
  );
}

export function PublicAnalytics({
  access,
  locked,
}: {
  access: GestorAccess;
  /**
   * Conta grátis: o painel fica preso ao município do cadastro, achado pelo
   * código ou, se não houver, pelo nome. O Gestor Público (e o admin) não
   * recebe este valor e vê todos os municípios.
   */
  locked?: { code?: string; name?: string };
}) {
  // Quem chega da página inicial já vem com o município (e o ano) escolhidos.
  const params = useSearchParams();
  const urlYear = Number(params.get("ano"));
  const urlHasYear =
    Number.isInteger(urlYear) && urlYear >= 2000 && urlYear <= 2100;
  // Enquanto ninguém escolhe o ano (nem o endereço traz), o ano é o padrão: o último
  // completo ou, se a cidade não tem compras nele, o mais recente que tem.
  const [yearPicked, setYearPicked] = useState(urlHasYear);
  const [picked, setFilters] = useState<PublicFilters>(() => {
    const year = urlHasYear ? urlYear : lastFullYear();
    return {
      municipality: /^[\w-]{1,20}$/.test(params.get("municipio") ?? "")
        ? params.get("municipio")!
        : "",
      startYear: year,
      endYear: year,
    };
  });
  const [feature, setFeature] = useState("");
  const prices = usePrices();
  // A lista só traz municípios com dados. Um município vindo do endereço que
  // não está nela vira "Todos os municípios", para não pedir gráficos vazios.
  const munList = useQuery({
    ...opts,
    staleTime: 3_600_000,
    queryKey: ["atlas-live", "municipalities"],
    queryFn: () => unwrap(getMunicipalities()),
  });
  const elements = munList.data?.data.elements ?? [];
  const lockedCode = locked
    ? (elements.find((m) => locked.code && m.codigo_municipio === locked.code) ??
        elements.find((m) => locked.name && sameName(m.nome_municipio, locked.name)))
        ?.codigo_municipio
    : undefined;
  // Conta grátis sem município reconhecido: não mostra nada, nem "todos".
  const lockMissing = !!locked && munList.isSuccess && !lockedCode;
  const chosen: PublicFilters = locked
    ? { ...picked, municipality: lockedCode ?? "" }
    : picked;
  const listReady = locked
    ? !!lockedCode
    : !chosen.municipality || !munList.isPending;
  const base: PublicFilters =
    !chosen.municipality ||
    (munList.data?.data.elements ?? []).some(
      (m) => m.codigo_municipio === chosen.municipality,
    )
      ? chosen
      : { ...chosen, municipality: "" };
  const years = useQuery({
    ...opts,
    enabled: listReady,
    queryKey: ["atlas-public", "years", base.municipality],
    queryFn: () => unwrap(getPublicYears(base.municipality)),
  });
  const shownYear = yearPicked
    ? base.startYear
    : defaultYear(base.startYear, years.data);
  const filters: PublicFilters =
    shownYear === base.startYear
      ? base
      : { ...base, startYear: shownYear, endYear: shownYear };
  // Ano sem compras: os gráficos voltam vazios e cada bloco avisa sozinho.
  const yearHasData = years.data
    ? years.data.some(
        (r) => r.ano === filters.startYear && (r.valor_total ?? 0) > 0,
      )
    : true;
  // No ano padrão, espera a lista de anos para não pedir (nem mostrar) um ano vazio.
  const ready = listReady && (yearPicked || !years.isPending);
  const queries = usePublicAnalytics(filters, ready, false);
  const totals = useQuery({
    ...opts,
    enabled: ready,
    queryKey: ["atlas-public", "year-totals", filters],
    queryFn: () => unwrap(getPublicYearTotals(filters)),
  });
  const purchases = useQuery({
    ...opts,
    enabled: ready,
    queryKey: ["atlas-public", "purchases", filters],
    queryFn: () => unwrap(getPublicPurchases(filters)),
  });
  const nature = useQuery({
    ...opts,
    enabled: ready,
    queryKey: ["atlas-public", "nature", filters],
    queryFn: () => unwrap(getPublicNature(filters)),
  });

  const list = queries.municipalities.data?.data.elements ?? [];
  const name = filters.municipality
    ? (list.find((m) => m.codigo_municipio === filters.municipality)
        ?.nome_municipio ?? filters.municipality)
    : "Todos os municípios";
  const local = useQuery({
    ...opts,
    enabled: ready && !!filters.municipality && list.length > 0,
    queryKey: ["atlas-public", "local", filters, name],
    queryFn: () => unwrap(getPublicLocalShare(filters, name)),
  });
  const year = filters.startYear ?? lastFullYear();
  const notYet =
    !!filters.municipality &&
    list.find((m) => m.codigo_municipio === filters.municipality)?.com_dados ===
      false;
  const yearOptions = [
    ...new Set([
      ...(years.data ?? [])
        .filter((r) => (r.valor_total ?? 0) > 0)
        .map((r) => r.ano),
      year,
    ]),
  ].sort((a, b) => b - a);

  const values = queries.values.data
    ? sizeShares(sortSizes(queries.values.data))
    : [];
  // A fonte junta os fornecedores sem porte como "1"; ficam fora da contagem.
  const knownCompanies = (queries.companies.data ?? []).filter(
    (r) => r.label !== "NÃO INFORMADO",
  );
  const totalCompanies = knownCompanies.reduce((s, r) => s + r.value, 0);
  const companyRows = sortSizes(knownCompanies).map((r: SizeRecord) => ({
    ...r,
    share: totalCompanies ? (r.value / totalCompanies) * 100 : 0,
  }));
  // Sem porte conhecido, "ME 0%" passaria uma ideia errada: a tela avisa.
  const unknown = sizeUnknown(queries.values.data);
  const get = (label: string) =>
    unknown ? undefined : values.find((v) => v.label === label);
  const count = (label: string) =>
    knownCompanies.find((r) => r.label === label)?.value ?? 0;
  const noData =
    (years.isSuccess && !yearHasData) ||
    (queries.values.isSuccess && queries.values.data.length === 0);

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[clamp(28px,3vw,36px)] leading-tight font-extrabold tracking-[-0.02em]">
            {locked && lockedCode
              ? `Compras públicas de ${name}`
              : "Compras públicas municipais"}
          </h1>
          <DataUpdateBadge />
        </div>
        <Lead>
          {locked
            ? "Escolha o ano para ver quanto foi pago e quanto disso foi para microempresas e para empresas de pequeno porte."
            : "Escolha um município e um ano para ver quanto foi pago e quanto disso foi para microempresas e para empresas de pequeno porte."}
        </Lead>
      </header>

      <section
        aria-label="Filtros"
        className="no-print grid grid-cols-1 items-end gap-3 rounded-2xl border border-line bg-white p-4 md:grid-cols-[minmax(0,2fr)_minmax(140px,1fr)_auto] md:p-5"
      >
        <div>
          {locked ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Município</span>
              <button
                type="button"
                onClick={() => setFeature("Outros municípios")}
                className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-input bg-white px-3 text-left text-[15px]"
              >
                <span>
                  {lockedCode ? name : (locked.name ?? "Seu município")}{" "}
                  <span className="text-muted-foreground">
                    · seu município
                  </span>
                </span>
                <LockKeyhole
                  size={15}
                  className="text-[#a86a00]"
                  aria-label="Outros municípios no plano Gestor Público"
                />
              </button>
            </div>
          ) : (
            <MunicipalitySelect
              municipalities={list}
              value={filters.municipality}
              disabled={queries.municipalities.isPending}
              searchDisabled={queries.municipalities.isPending}
              label="Município"
              placeholder="Todos os municípios"
              onChange={(municipality) =>
                setFilters({ ...filters, municipality })
              }
            />
          )}
        </div>
        <YearSelect
          label="Ano"
          value={year}
          years={yearOptions}
          onChange={(y) => {
            setYearPicked(true);
            setFilters({ ...filters, startYear: y, endYear: y });
          }}
        />
        <div className="flex flex-wrap gap-2 max-md:[&>*]:flex-1">
          {access.premium ? (
            <>
              <button
                type="button"
                className="ds-btn ds-btn-outline"
                onClick={() => window.print()}
              >
                <Download size={16} aria-hidden />
                Baixar PDF
              </button>
              <PublicExport access={access} filters={filters} />
            </>
          ) : (
            ["Baixar PDF", "Baixar CSV"].map((label) => (
              <button
                key={label}
                type="button"
                className="ds-btn ds-btn-outline"
                onClick={() => setFeature(label)}
              >
                <LockKeyhole size={15} className="text-[#a86a00]" aria-hidden />
                {label}
                <span className="sr-only"> (plano Gestor Público)</span>
              </button>
            ))
          )}
        </div>
        {queries.municipalities.isError && (
          <p role="alert" className="col-span-full text-[15px] text-danger">
            Não foi possível carregar a lista de municípios.{" "}
            <button
              type="button"
              className="inline-flex min-h-11 items-center font-semibold underline"
              onClick={() => void queries.municipalities.refetch()}
            >
              Tentar novamente
            </button>
          </p>
        )}
      </section>

      {locked && lockedCode ? (
        <p className="no-print rounded-lg bg-tint px-4 py-2.5 text-[15px]">
          Sua conta grátis mostra os dados de <strong>{name}</strong>, o
          município do seu cadastro.{" "}
          <Link href="/assinar" className="font-semibold underline">
            Ver todos os municípios com o Gestor Público
          </Link>
        </p>
      ) : locked ? null : (
        <DataCoverageNote municipalities={list} className="no-print" />
      )}

      <p className="hidden text-[15px] print:block">
        Município: <strong>{name}</strong> · Ano: <strong>{year}</strong>
      </p>

      {lockMissing ? (
        <div role="status" className="rounded-2xl border border-line bg-white p-6">
          <h2 className="text-xl font-bold">
            {locked?.name
              ? "Não encontramos os dados do município da sua conta"
              : "Sua conta ainda não tem um município"}
          </h2>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {locked?.name ? (
              `${locked.name} ainda não tem compras na nossa base. Fale com a gente se achar que isso é um erro.`
            ) : (
              <>
                A conta grátis mostra um município só. Para ver todos os
                municípios,{" "}
                <Link href="/assinar" className="font-bold text-ink underline">
                  assine o Gestor Público
                </Link>
                .
              </>
            )}
          </p>
        </div>
      ) : years.isError || (locked && munList.isError) ? (
        <div
          role="alert"
          className="rounded-2xl border border-line bg-white p-6"
        >
          <h2 className="text-xl font-bold">
            Não foi possível carregar os dados agora
          </h2>
          <p className="mt-1 text-[15px] text-muted-foreground">
            A fonte de dados pode estar iniciando. Espere alguns segundos e{" "}
            <button
              type="button"
              className="font-semibold text-ink underline"
              onClick={() =>
                void (munList.isError ? munList.refetch() : years.refetch())
              }
            >
              tente novamente
            </button>
            .
          </p>
        </div>
      ) : (
        <>
          {notYet ? (
            <NoDataYet name={name} municipalities={list} noteAbove />
          ) : (
            noData && (
              <div
                role="status"
                className="rounded-2xl border border-line bg-white p-6"
              >
                <h2 className="text-xl font-bold">
                  Sem compras registradas em {year}
                </h2>
                <p className="mt-1 text-[15px] text-muted-foreground">
                  Não há compras de {name} em {year}. Os blocos que dependem
                  delas aparecem vazios; tente outro ano ou outro município.
                </p>
              </div>
            )
          )}
          <section
            aria-label="Indicadores principais"
            className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4"
          >
            {totals.isPending || queries.values.isPending ? (
              [1, 2, 3].map((i) => (
                <div
                  key={i}
                  role="status"
                  aria-label="Carregando"
                  className="h-40 animate-pulse rounded-2xl bg-white first:col-span-2 md:first:col-span-1"
                />
              ))
            ) : (
              <>
                <SummaryCard
                  dark
                  title={
                    <>
                      Gasto com compras*
                      <ScopeHelp tone="dark" />
                    </>
                  }
                  big={purchases.data ? money(purchases.data.valor) : "—"}
                  note={
                    purchases.data ? (
                      <>
                        {`${name} em ${yearLabel(year)}${purchases.data.licitacoes ? ` · ${int(purchases.data.licitacoes)} empenhos` : ""}`}
                        <ScopeNote className="mt-1.5 [&_a]:text-[#8fbfff]" />
                      </>
                    ) : purchases.isError ? (
                      "Não foi possível carregar o gasto com compras."
                    ) : purchases.isPending ? (
                      "Carregando…"
                    ) : (
                      `Sem compras registradas de ${name} em ${year}.`
                    )
                  }
                />
                {(["ME", "EPP"] as const).map((label) => (
                  <SummaryCard
                    key={label}
                    title={
                      label === "ME"
                        ? "Microempresas (ME)"
                        : "Pequeno porte (EPP)"
                    }
                    big={get(label) ? pct(get(label)!.share) : "—"}
                    meter={
                      get(label)
                        ? {
                            value: get(label)!.share,
                            color: sizeMeta(label).color,
                          }
                        : undefined
                    }
                    note={
                      get(label)
                        ? `do valor${totalCompanies ? ` · ${int(count(label))} de ${int(totalCompanies)} empresas vencedoras` : ""}`
                        : queries.values.isError
                          ? "Não foi possível carregar."
                          : unknown
                            ? "Porte das empresas ainda em consulta."
                            : "Sem compras registradas neste ano."
                    }
                  />
                ))}
              </>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel
              id="t-valor"
              title="Valor pago por porte"
              description="% do valor total · a barra vai de 0% a 100%"
            >
              <Loadable
                query={queries.values}
                label="o valor por porte"
                isEmpty={(d) => d.length === 0}
              >
                {() =>
                  unknown ? (
                    <SizeUnknownNote rows={queries.values.data} compact />
                  ) : (
                    <PorteBars rows={values} format={money} />
                  )
                }
              </Loadable>
            </Panel>
            <Panel
              id="t-empresas"
              title="Empresas vencedoras por porte"
              description="% das empresas com porte informado · a barra vai de 0% a 100%"
            >
              <Loadable
                query={queries.companies}
                label="as empresas por porte"
                isEmpty={(d) => d.length === 0}
              >
                {() =>
                  unknown ? (
                    <SizeUnknownNote rows={queries.values.data} compact />
                  ) : (
                  <PorteBars
                    rows={companyRows}
                    format={(v) =>
                      `${int(v)} ${v === 1 ? "empresa" : "empresas"}`
                    }
                  />
                  )
                }
              </Loadable>
              <p className="mt-5 border-t border-line pt-4 text-sm text-muted-foreground">
                Empresas sem porte informado não entram nesta conta, para não
                distorcer a divisão entre ME, EPP e demais empresas.
              </p>
            </Panel>
          </div>

          {filters.municipality && (
            <Panel
              id="t-cidade"
              title="Quanto fica na cidade?"
              description="% do valor pago a fornecedores do próprio município"
            >
              <Loadable query={local} label="a origem dos fornecedores">
                {(share) =>
                  share == null ? (
                    <p className="text-[15px] text-muted-foreground">
                      Não há dados de origem dos fornecedores para este ano.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      <p className="text-[15px]">
                        <strong className="tabular-nums">{pct(share)}</strong>{" "}
                        foi pago a fornecedores de {name}. O restante foi para
                        empresas de outras cidades e estados ou para
                        fornecedores sem local informado.
                      </p>
                      <Meter value={share} color="#001e2d" height="h-4" />
                    </div>
                  )
                }
              </Loadable>
            </Panel>
          )}

          <Panel
            id="t-natureza"
            title={
              filters.municipality
                ? "Em que a prefeitura gasta*"
                : "Em que as prefeituras gastam*"
            }
            description="Os 7 elementos de despesa, do maior para o menor · elemento sem gasto aparece com R$ 0"
          >
            <Loadable query={nature} label="em que a prefeitura gasta">
              {(rows) => <ElementList rows={rows} />}
            </Loadable>
          </Panel>
        </>
      )}

      <p className="text-sm text-muted-foreground">
        Fonte: despesas pagas municipais (TCE-CE), organizadas pelo Atlas.
        Microempresas (ME) e empresas de pequeno porte (EPP) aparecem sempre
        separadas. Empresas sem porte informado aparecem à parte.{" "}
        <Link href="/metodologia" className="font-semibold underline">
          Metodologia
        </Link>
      </p>

      {!access.premium && (
        <section
          aria-labelledby="mais-analises"
          className="no-print rounded-2xl bg-ink p-6 text-white sm:p-9"
        >
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-[560px]">
              <span className="inline-flex rounded-full bg-warning-tint px-3 py-1 text-sm font-bold text-warning">
                Plano Gestor Público
              </span>
              <h2
                id="mais-analises"
                className="mt-3 text-[clamp(24px,2.6vw,30px)] leading-tight font-bold"
              >
                {locked
                  ? "Todos os municípios e seis análises a mais"
                  : "Seis análises a mais para o mesmo município"}
              </h2>
              <p className="mt-2 text-[17px] text-on-dark">
                {locked
                  ? "Sua conta grátis continua valendo. Ao assinar, você libera os 184 municípios do Ceará e os relatórios para baixar."
                  : "Com relatórios prontos para baixar. Disponível no plano Gestor Público."}
              </p>
            </div>
            <Link
              href="/assinar"
              className="inline-flex min-h-12 items-center rounded-lg bg-[#f5a623] px-5 text-[15px] font-bold text-ink hover:bg-[#ffb93f]"
            >
              Assinar o Gestor Público · {currency(prices.gestor)}/mês
            </Link>
          </div>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LOCKED.map((item) => (
              <li key={item.title}>
                <button
                  type="button"
                  onClick={() => setFeature(item.title)}
                  className="flex h-full min-h-11 w-full items-start gap-3.5 rounded-xl border border-[#1d4258] bg-[#062a3d] p-4 text-left hover:border-[#f5a623]"
                >
                  <item.icon
                    size={22}
                    className="mt-0.5 shrink-0 text-[#5fd0d6]"
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{item.title}</span>
                    <span className="mt-1 block text-sm text-on-dark">
                      {item.text}
                    </span>
                  </span>
                  <LockKeyhole
                    size={16}
                    className="mt-1 shrink-0 text-[#f5a623]"
                    aria-label="Disponível no plano Gestor Público"
                  />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <PremiumPrompt
        open={!!feature}
        onOpenChange={(open) => {
          if (!open) setFeature("");
        }}
        feature={feature}
      />
    </div>
  );
}
