"use client";
import { useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Lock, Search } from "lucide-react";
import { ElementList } from "@/features/analytics/components/ElementList";
import {
  getMunicipalities,
  type ApiResult,
} from "@/features/analytics/api/live";
import {
  getDataUpdate,
  getPublicLocalShare,
  getPublicNature,
  getPublicPurchases,
  getPublicSizeValues,
  getPublicYears,
} from "@/features/analytics/api/public";
import {
  ScopeHelp,
  ScopeNote,
} from "@/features/analytics/components/ScopeNote";
import { monthLabel } from "@/features/analytics/atualizacao";
import {
  money,
  pct,
  sameName,
  sizeShares,
  titleCase,
} from "@/features/analytics/gestor-contracts";
import { sizeMeta, sizeUnknown, sortSizes } from "@/features/analytics/sizes";
import { SizeUnknownNote } from "@/features/analytics/components/SizeUnknownNote";
import { LoadingDots } from "@/shared/components/LoadingDots";
import {
  DataCoverageNote,
  NoDataYet,
} from "@/features/analytics/components/DataCoverageNote";

async function unwrap<T>(r: Promise<ApiResult<T>>) {
  const v = await r;
  if (!v.ok) throw new Error(v.message);
  return v.data;
}
const opts = {
  staleTime: 300_000,
  retry: false,
  refetchOnWindowFocus: false,
} as const;
const ATALHOS = ["Aquiraz", "Aracati", "Araripe"];
const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

type Mun = { code: string; name: string; dados?: boolean };

/** Primeira tela (busca + resultado), faixa de fontes e "Três perguntas". */
export function LandingMunicipio() {
  const munQuery = useQuery({
    ...opts,
    staleTime: 3_600_000,
    queryKey: ["atlas-live", "municipalities"],
    queryFn: () => unwrap(getMunicipalities()),
  });
  const list: Mun[] = useMemo(
    () =>
      (munQuery.data?.data.elements ?? [])
        .map((m) => ({
          code: m.codigo_municipio,
          dados: m.com_dados,
          name:
            m.nome_municipio === m.nome_municipio.toUpperCase()
              ? titleCase(m.nome_municipio)
              : m.nome_municipio,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [munQuery.data],
  );

  const [picked, setPicked] = useState<string | null>(null);
  // Abre num município com dados (Aquiraz, se já estiver na base).
  const comDados = list.filter((m) => m.dados !== false);
  const fallback =
    comDados.find((m) => sameName(m.name, "Aquiraz")) ?? comDados[0] ?? list[0];
  const mun = list.find((m) => m.code === picked) ?? fallback;

  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const matches = q.trim()
    ? list.filter((m) => norm(m.name).includes(norm(q)))
    : list;
  const named = ATALHOS.map((n) =>
    comDados.find((m) => sameName(m.name, n)),
  ).filter((m): m is Mun => !!m);
  // Se a base ainda não tem esses municípios, sugere os primeiros que têm dados.
  const atalhos = named.length ? named : comDados.slice(0, 3);

  // Com a lista inteira, a opção marcada pelo teclado precisa ficar à vista.
  const showOption = (i: number) =>
    requestAnimationFrame(() =>
      document
        .getElementById(`${listId}-${i}`)
        ?.scrollIntoView({ block: "nearest" }),
    );

  const choose = (m: Mun) => {
    setPicked(m.code);
    setQ(m.name);
    setOpen(false);
  };
  const goToRetrato = () =>
    document
      .getElementById("retrato")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });

  // ----------------------------------------------------------- dados
  const code = mun?.code ?? "";
  const years = useQuery({
    ...opts,
    enabled: !!code,
    queryKey: ["atlas-public", "years", code],
    queryFn: () => unwrap(getPublicYears(code)),
  });
  const withData = (years.data ?? [])
    .filter((r) => (r.valor_total ?? 0) > 0)
    .sort((a, b) => a.ano - b.ano);
  const now = new Date().getFullYear();
  // Ano de referência: o último ano fechado com dados (o ano corrente ainda está em andamento).
  const ref =
    [...withData].reverse().find((r) => r.ano < now) ??
    withData[withData.length - 1];
  const refYear = ref?.ano;
  const filters = { municipality: code, startYear: refYear, endYear: refYear };
  const values = useQuery({
    ...opts,
    enabled: !!code && !!refYear,
    queryKey: ["atlas-public", "values", filters],
    queryFn: () => unwrap(getPublicSizeValues(filters)),
  });
  const purchases = useQuery({
    ...opts,
    enabled: !!code && !!refYear,
    queryKey: ["atlas-public", "purchases", filters],
    queryFn: () => unwrap(getPublicPurchases(filters)),
  });
  // Perguntas 03 e 04: o servidor só devolve os números para quem tem conta.
  const local = useQuery({
    ...opts,
    enabled: !!code && !!refYear,
    queryKey: ["atlas-public", "local", filters, mun?.name],
    queryFn: () => getPublicLocalShare(filters, mun!.name),
  });
  const nature = useQuery({
    ...opts,
    enabled: !!code && !!refYear,
    queryKey: ["atlas-public", "nature", filters],
    queryFn: () => getPublicNature(filters),
  });
  const update = useQuery({
    ...opts,
    staleTime: 3_600_000,
    queryKey: ["atlas-public", "update"],
    queryFn: () => getDataUpdate(),
  });
  const updatedUntil = update.data?.ok ? update.data.data : null;

  const shares = values.data ? sizeShares(sortSizes(values.data)) : [];
  // Sem porte conhecido, "ME 0%" passaria uma ideia errada: pontinhos e aviso.
  const unknownSize = sizeUnknown(values.data);
  const share = (label: string) =>
    unknownSize ? undefined : shares.find((s) => s.label === label)?.share;
  const me = share("ME");
  const epp = share("EPP");
  const localLocked = !!local.data && !local.data.ok && !!local.data.locked;
  const localShare = local.data?.ok ? local.data.data : null;
  const natureLocked = !!nature.data && !nature.data.ok && !!nature.data.locked;

  // isLoading, não isPending: consulta desligada (sem município) fica "pending" para sempre.
  const loadingYears = munQuery.isLoading || years.isLoading;
  const failed = munQuery.isError || years.isError;
  const noData = years.isSuccess && !ref;
  const name = mun?.name ?? "seu município";
  const dash = loadingYears ? <LoadingDots /> : "—";

  return (
    <>
      {/* ------------------------------------------------ Hero (design novo, escuro) */}
      <section
        id="busca"
        aria-labelledby="t-hero"
        className="scroll-mt-20 overflow-x-clip bg-ink pt-28 pb-16 text-white sm:pt-32 sm:pb-20 lg:flex lg:min-h-[100svh] lg:items-center lg:pt-28 lg:pb-24"
      >
        {/* Mesma largura do menu (até 1360px), para alinhar com o logo e respirar mais */}
        <div className="mx-auto grid w-[min(1360px,calc(100%-40px))] items-center gap-12 md:w-[min(1360px,calc(100%-64px))] lg:grid-cols-[1.05fr_1fr] lg:gap-20 xl:w-[min(1360px,calc(100%-96px))]">
          <div className="flex min-w-0 flex-col gap-6 lg:gap-7">
            <h1
              id="t-hero"
              className="text-[clamp(40px,5.4vw,72px)] leading-[1.02] font-extrabold tracking-[-0.04em]"
            >
              Como o seu município{" "}
              <span className="text-[#569eff]">compra?</span>
            </h1>
            <p className="max-w-[520px] text-[clamp(18px,1.5vw,20px)] leading-relaxed text-[#c9dbe8]">
              Veja quanto a prefeitura gasta, de quem ela compra e quanto fica
              com microempresas e empresas de pequeno porte da cidade.
            </p>

            <div className="relative w-full max-w-[560px]">
              <div className="flex min-h-[66px] items-center gap-3 rounded-2xl border-2 border-white/25 bg-white/5 py-2 pr-2 pl-4 transition-colors duration-300 focus-within:border-[#8fbfff] sm:pl-5">
                <Search
                  size={22}
                  className="shrink-0 text-[#9fb6c7]"
                  aria-hidden
                />
                <label htmlFor="busca-municipio" className="sr-only">
                  Nome do município
                </label>
                <input
                  ref={inputRef}
                  id="busca-municipio"
                  type="search"
                  role="combobox"
                  autoComplete="off"
                  aria-expanded={open}
                  aria-controls={listId}
                  aria-activedescendant={
                    open && matches[active] ? `${listId}-${active}` : undefined
                  }
                  placeholder="Seu município"
                  value={q}
                  disabled={munQuery.isPending}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setOpen(true);
                    setActive(0);
                  }}
                  onFocus={() => setOpen(true)}
                  onBlur={() => setTimeout(() => setOpen(false), 150)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setOpen(true);
                      const next = Math.min(active + 1, matches.length - 1);
                      setActive(next);
                      showOption(next);
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      const prev = Math.max(active - 1, 0);
                      setActive(prev);
                      showOption(prev);
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      const m = matches[active];
                      if (m) {
                        choose(m);
                        goToRetrato();
                      }
                    } else if (e.key === "Escape") setOpen(false);
                  }}
                  className="min-w-0 flex-1 self-stretch bg-transparent text-[17px] text-white outline-none sm:text-[19px] placeholder:text-[#9fb6c7]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const typed =
                      q.trim() && !sameName(q, mun?.name)
                        ? matches[0]
                        : undefined;
                    if (typed) choose(typed);
                    else setOpen(false);
                    goToRetrato();
                  }}
                  className="inline-flex min-h-12 shrink-0 items-center rounded-[11px] bg-white px-4 text-base font-extrabold whitespace-nowrap text-ink transition-colors duration-300 hover:bg-[#dcebff] focus-visible:outline-[#8fbfff] sm:px-5"
                >
                  Ver dados
                </button>
              </div>
              {open && (
                <ul
                  id={listId}
                  role="listbox"
                  aria-label="Municípios"
                  className="absolute inset-x-0 top-[calc(100%+8px)] z-20 max-h-[360px] overflow-auto rounded-[14px] border border-white/15 bg-[#06293d] p-2 shadow-[0_20px_40px_-18px_rgba(0,0,0,0.6)]"
                >
                  {matches.map((m, i) => (
                    <li
                      key={m.code}
                      id={`${listId}-${i}`}
                      role="option"
                      aria-selected={m.code === mun?.code}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        choose(m);
                        goToRetrato();
                      }}
                      onMouseEnter={() => setActive(i)}
                      className={`flex min-h-12 cursor-pointer items-center rounded-[10px] px-3.5 text-[17px] text-white ${i === active ? "bg-white/10" : ""} ${m.code === mun?.code ? "font-bold" : ""}`}
                    >
                      <span className="flex-1">{m.name}</span>
                      {m.dados === false && (
                        <span className="text-sm font-normal text-[#a9c1d3]">
                          sem dados ainda
                        </span>
                      )}
                    </li>
                  ))}
                  {!matches.length && (
                    <li className="px-3.5 py-3 text-base text-[#a9c1d3]">
                      Nenhum município com esse nome.
                    </li>
                  )}
                </ul>
              )}
            </div>

            {atalhos.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-[15px] text-[#a9c1d3]">
                  Experimente:
                </span>
                {atalhos.map((m) => {
                  const on = m.code === mun?.code;
                  return (
                    <button
                      key={m.code}
                      type="button"
                      aria-pressed={on}
                      onClick={() => choose(m)}
                      className={`min-h-11 rounded-full border-[1.5px] px-4 text-[15px] font-semibold text-white transition-colors duration-300 focus-visible:outline-[#8fbfff] ${on ? "border-[#8fbfff] bg-[#1677ff]/25" : "border-white/25 bg-transparent hover:border-white/60"}`}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            )}
            <DataCoverageNote
              municipalities={(munQuery.data?.data.elements ?? []).map((m) => ({
                ...m,
                nome_municipio:
                  list.find((x) => x.code === m.codigo_municipio)?.name ??
                  m.nome_municipio,
              }))}
              className="max-w-[560px]"
            />
            {munQuery.isError && (
              <p role="alert" className="text-[15px] text-[#ffb4ab]">
                Não foi possível carregar a lista de municípios.{" "}
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center font-semibold underline focus-visible:outline-[#8fbfff]"
                  onClick={() => void munQuery.refetch()}
                >
                  Tentar novamente
                </button>
              </p>
            )}
          </div>

          <div className="relative min-w-0 lg:pb-16">
            <div className="relative aspect-[5/4] overflow-hidden rounded-3xl">
              <Image
                src="/images/atlas-generated/empreendedora.webp"
                alt="Empresária em seu escritório, segurando um tablet"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover object-[75%_center]"
              />
            </div>
            <section
              aria-live="polite"
              aria-label={`Resultado de ${name}`}
              className="relative mx-3 -mt-10 overflow-hidden rounded-[18px] border border-white/15 bg-ink shadow-[0_30px_60px_-28px_rgba(0,0,0,0.7)] lg:absolute lg:right-0 lg:bottom-0 lg:-left-16 lg:mx-0 lg:mt-0"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3">
                <p className="text-[17px] font-extrabold text-white">
                  {name}
                  {refYear && (
                    <span className="font-medium text-[#a9c1d3]">
                      {" "}
                      · {refYear}
                    </span>
                  )}
                </p>
                <span className="text-sm text-[#a9c1d3]">
                  Fonte: TCE-CE
                  {updatedUntil && ` · dados até ${monthLabel(updatedUntil)}`}
                </span>
              </div>
              {/* Três colunas só cabem a partir de 2xl; antes, o gasto ocupa a linha de cima. */}
              <dl className="grid sm:grid-cols-2 2xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.1fr)_minmax(0,1.25fr)]">
                {[
                  {
                    k: (
                      <>
                        Gasto com compras*
                        <ScopeHelp tone="dark" />
                      </>
                    ),
                    v: purchases.data
                      ? money(purchases.data.valor)
                      : purchases.isLoading
                        ? <LoadingDots label="Carregando o gasto com compras" />
                        : dash,
                    c: "text-white",
                    suffix: false,
                  },
                  {
                    k: "Microempresas",
                    v:
                      me != null ? (
                        pct(me)
                      ) : values.isLoading || unknownSize ? (
                        <LoadingDots
                          label={unknownSize ? "Porte das empresas ainda em consulta" : "Carregando"}
                        />
                      ) : (
                        dash
                      ),
                    c: "text-[#8fbfff]",
                    suffix: me != null,
                  },
                  {
                    k: "Empresa de pequeno porte",
                    v:
                      epp != null ? (
                        pct(epp)
                      ) : values.isLoading || unknownSize ? (
                        <LoadingDots
                          label={unknownSize ? "Porte das empresas ainda em consulta" : "Carregando"}
                        />
                      ) : (
                        dash
                      ),
                    c: "text-[#6fd6dc]",
                    suffix: epp != null,
                  },
                ].map((x, i) => (
                  <div
                    key={i}
                    className={`flex items-baseline justify-between gap-3 px-5 py-3 sm:flex-col sm:items-start sm:gap-0.5 sm:py-4 ${i === 0 ? "border-b border-white/10 sm:col-span-2 2xl:col-span-1 2xl:border-r 2xl:border-b-0" : i === 1 ? "border-b border-white/10 sm:border-r sm:border-b-0" : ""}`}
                  >
                    <dt
                      className={`flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap ${i === 0 ? "text-[#a9c1d3]" : x.c}`}
                    >
                      {x.k}
                    </dt>
                    <dd
                      className={`text-[26px] leading-tight font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums sm:text-[30px] ${x.c}`}
                    >
                      {x.v}
                      {x.suffix && (
                        <span className="text-sm font-semibold tracking-normal text-[#a9c1d3]">
                          {" "}
                          do valor
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              <ScopeNote className="border-t border-white/10 px-5 pt-2.5 pb-3 text-[#c9dbe8] [&_a]:text-[#8fbfff]" />
            </section>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Faixa de fontes (restaurada) */}
      <div className="border-y border-line bg-[#f8fafc]">
        <div className="ds-wrap flex flex-wrap items-center gap-x-7 gap-y-2.5 py-[18px] text-base text-[#22394a]">
          <strong className="text-sm tracking-[0.12em] text-[#3d5466]">
            FONTES OFICIAIS
          </strong>
          <span>
            <strong className="text-ink">TCE-CE</strong> · despesas pagas
            dos municípios
          </span>
          <span>
            <strong className="text-ink">PNCP</strong> · Portal Nacional de
            Contratações Públicas
          </span>
        </div>
      </div>

      {/* ------------------------------------------------ Três perguntas (restaurada) */}
      <section
        id="retrato"
        aria-labelledby="t-retrato"
        className="scroll-mt-20 py-14 sm:py-20 lg:py-24"
      >
        <div className="ds-wrap flex flex-col gap-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-[720px]">
              <p className="mb-2.5 text-sm font-bold tracking-[0.14em] text-[#3d5466]">
                O QUE O ATLAS MOSTRA
              </p>
              <h2
                id="t-retrato"
                className="text-[clamp(30px,3.2vw,44px)] leading-[1.1] font-extrabold tracking-[-0.025em]"
              >
                Quatro perguntas sobre {name}
              </h2>
            </div>
            <Link
              href={
                mun
                  ? `/poder-publico?municipio=${mun.code}${refYear ? `&ano=${refYear}` : ""}`
                  : "/poder-publico"
              }
              className="inline-flex min-h-[52px] items-center gap-2.5 rounded-xl bg-ink px-5 text-[17px] font-bold text-white hover:bg-[#123a52]"
            >
              Ver todos os gráficos de {name}
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>

          {failed ? (
            <p
              role="alert"
              className="rounded-2xl border border-line bg-white p-6 text-[17px]"
            >
              Não foi possível carregar os dados agora.{" "}
              <button
                type="button"
                className="inline-flex min-h-11 items-center font-semibold underline"
                onClick={() =>
                  void (munQuery.isError ? munQuery.refetch() : years.refetch())
                }
              >
                Tentar novamente
              </button>
            </p>
          ) : noData ? (
            <NoDataYet
              name={name}
              municipalities={list.map((m) => ({
                codigo_municipio: m.code,
                nome_municipio: m.name,
                com_dados: m.dados,
              }))}
            />
          ) : (
            <ol className="flex flex-col border-t border-line">
              <Fato
                n="01"
                titulo="Quanto a prefeitura compra?*"
                texto={`O que a prefeitura pagou${refYear ? ` em ${refYear}` : ""} para comprar bens, serviços e obras. Salários, dívidas e repasses ficam de fora.`}
              >
                {purchases.data ? (
                  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
                    <span className="text-[clamp(40px,4vw,56px)] leading-none font-extrabold tracking-[-0.03em] tabular-nums">
                      {money(purchases.data.valor)}
                    </span>
                    <span className="text-base text-[#3d5466]">
                      {purchases.data.licitacoes > 0 &&
                        `em ${purchases.data.licitacoes.toLocaleString("pt-BR")} empenhos · `}
                      <Link
                        href="/metodologia"
                        className="font-semibold text-[#084aa8] underline"
                      >
                        como calculamos
                      </Link>
                    </span>
                  </div>
                ) : purchases.isError ? (
                  <BlockError
                    label="o gasto com compras"
                    retry={() => void purchases.refetch()}
                  />
                ) : purchases.isSuccess ? (
                  <p className="text-[17px] text-[#3d5466]">
                    Não há compras registradas neste ano.
                  </p>
                ) : (
                  <Skeleton lines={1} tall />
                )}
              </Fato>

              <Fato
                n="02"
                titulo="De quem ela compra?"
                texto={
                  me != null && epp != null ? (
                    <>
                      <strong className="text-[#0b4fb3]">{pct(me)}</strong> do
                      valor foi para microempresas e{" "}
                      <strong className="text-[#077078]">{pct(epp)}</strong>{" "}
                      para empresas de pequeno porte.
                    </>
                  ) : values.isError ? (
                    "Não foi possível carregar a divisão por porte."
                  ) : (
                    "Quanto do valor foi para microempresas e para empresas de pequeno porte."
                  )
                }
              >
                {values.isError ? (
                  <BlockError
                    label="a divisão por porte"
                    retry={() => void values.refetch()}
                  />
                ) : !values.data ? (
                  <Skeleton lines={2} />
                ) : unknownSize ? (
                  <SizeUnknownNote rows={values.data} compact />
                ) : (
                <div className="flex flex-col gap-2.5">
                  <div
                    aria-hidden
                    className="flex h-9 gap-0.5 overflow-hidden rounded-lg bg-[#e6ecf2]"
                  >
                    {shares.map((s) => (
                      <div
                        key={s.label}
                        style={{
                          width: `${s.share}%`,
                          background: sizeMeta(s.label).color,
                        }}
                      />
                    ))}
                  </div>
                  <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[15px] text-[#22394a]">
                    {shares.map((s) => (
                      <li key={s.label} className="flex items-center gap-1.5">
                        <span
                          aria-hidden
                          className="size-2.5 rounded-sm"
                          style={{ background: sizeMeta(s.label).color }}
                        />
                        {legend(s.label)}{" "}
                        <span className="tabular-nums">{pct(s.share)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                )}
              </Fato>

              <Fato
                n="03"
                titulo="Quanto fica na cidade?"
                locked={localLocked}
                texto={
                  localLocked ? (
                    `Quanto do dinheiro ficou com empresas de ${name} e quanto foi para outras cidades e estados.`
                  ) : localShare != null ? (
                    <>
                      <strong className="text-ink">{pct(localShare)}</strong>{" "}
                      foi pago a fornecedores do próprio município.
                    </>
                  ) : local.data && !local.data.ok ? (
                    "Não foi possível carregar a origem dos fornecedores."
                  ) : local.isSuccess ? (
                    "Não há dados de origem dos fornecedores para este ano."
                  ) : (
                    "Quanto do dinheiro ficou com empresas da cidade."
                  )
                }
              >
                {localLocked ? (
                  <LockedPreview compact />
                ) : local.data && !local.data.ok ? (
                  <BlockError
                    label="a origem dos fornecedores"
                    retry={() => void local.refetch()}
                  />
                ) : !local.data ? (
                  <Skeleton lines={1} />
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <div
                      aria-hidden
                      className="h-9 overflow-hidden rounded-lg bg-[#e6ecf2]"
                    >
                      <div
                        className="h-full bg-ink"
                        style={{ width: `${localShare ?? 0}%` }}
                      />
                    </div>
                    <span className="text-[15px] text-[#3d5466]">
                      O restante foi para empresas de outras cidades e estados ou
                      para fornecedores sem local informado.
                    </span>
                  </div>
                )}
              </Fato>

              <li className="grid gap-x-10 gap-y-5 border-b border-line py-8 md:grid-cols-[56px_minmax(0,1fr)]">
                <span aria-hidden className="text-lg font-extrabold text-[#8fa3b6]">
                  04
                </span>
                <div className="flex min-w-0 flex-col gap-5">
                  <div>
                    <h3 className="mb-1.5 flex flex-wrap items-center gap-2.5 text-[22px] font-extrabold">
                      Em que ela gasta?
                      {natureLocked && <FreeTag />}
                    </h3>
                    <p className="max-w-[560px] text-[17px] text-[#22394a]">
                      Os 7 elementos de despesa, do maior para o menor.
                      Elemento sem gasto continua na lista, com R$ 0.
                    </p>
                  </div>
                  {natureLocked ? (
                    <LockedPreview name={name} />
                  ) : nature.data && !nature.data.ok ? (
                    <BlockError
                      label="em que a prefeitura gasta"
                      retry={() => void nature.refetch()}
                    />
                  ) : !nature.data ? (
                    <Skeleton lines={7} />
                  ) : (
                    <>
                      <ElementList rows={nature.data.ok ? nature.data.data : []} />
                      <p className="text-sm text-[#3d5466]">
                        * Valores só destes 7 elementos, em despesas
                        pagas (TCE-CE).{" "}
                        <Link href="/metodologia" className="font-semibold underline">
                          Veja a metodologia
                        </Link>
                      </p>
                    </>
                  )}
                </div>
              </li>
            </ol>
          )}
        </div>
      </section>
    </>
  );
}

function legend(label: string) {
  if (label === "ME") return "Microempresas";
  if (label === "EPP") return "Pequeno porte";
  if (label === "DEMAIS") return "Demais";
  return "Não informado";
}

function Fato({
  n,
  titulo,
  texto,
  locked = false,
  children,
}: {
  n: string;
  titulo: string;
  texto: React.ReactNode;
  locked?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="grid items-center gap-x-10 gap-y-4 border-b border-line py-8 md:grid-cols-[56px_minmax(0,1fr)_minmax(0,1.1fr)]">
      <span aria-hidden className="text-lg font-extrabold text-[#8fa3b6]">
        {n}
      </span>
      <div>
        <h3 className="mb-1.5 flex flex-wrap items-center gap-2.5 text-[22px] font-extrabold">
          {titulo}
          {locked && <FreeTag />}
        </h3>
        <p className="text-[17px] text-[#22394a]">{texto}</p>
      </div>
      {children}
    </li>
  );
}

function FreeTag() {
  return (
    <span className="inline-flex min-h-6 items-center rounded-full bg-tint px-2 text-[13px] font-bold text-[#084aa8]">
      Conta grátis
    </span>
  );
}

/** Esqueleto no lugar do texto "Carregando…". */
function Skeleton({ lines, tall = false }: { lines: number; tall?: boolean }) {
  return (
    <div role="status" aria-label="Carregando" className="flex flex-col gap-3">
      {Array.from({ length: lines }, (_, i) => (
        <span
          key={i}
          className={`block animate-pulse rounded-md bg-[#e6ecf2] ${tall ? "h-12 w-3/5" : "h-3.5"}`}
          style={tall ? undefined : { width: `${100 - i * 9}%` }}
        />
      ))}
    </div>
  );
}

/** Erro ou tempo esgotado de um bloco, com nova tentativa. */
function BlockError({ label, retry }: { label: string; retry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-[14px] bg-canvas p-4 text-[15px]"
    >
      <span className="min-w-[200px] flex-1">
        <strong>Não foi possível carregar {label}.</strong> Os outros dados
        continuam valendo.
      </span>
      <button type="button" onClick={retry} className="ds-btn ds-btn-outline">
        Tentar novamente
      </button>
    </div>
  );
}

/**
 * Prévia desfocada para o visitante. É só desenho: os números bloqueados não
 * chegam ao navegador de quem não tem conta.
 */
function LockedPreview({
  name,
  compact = false,
}: {
  name?: string;
  compact?: boolean;
}) {
  const ghost = compact ? [100] : [100, 34, 15, 9, 3, 2, 1];
  return (
    <div
      className={`relative overflow-hidden rounded-[18px] border border-line bg-[#f8fafc] ${compact ? "p-4" : "min-h-[360px] px-6 py-1"}`}
    >
      <div aria-hidden className="flex flex-col gap-0 blur-[5px]">
        {ghost.map((w, i) => (
          <div
            key={i}
            className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_80px] items-center gap-5 py-3.5"
          >
            <span className="h-3 w-4/5 rounded bg-[#cbd6e0]" />
            <span className="h-3 rounded bg-[#e6ecf2]">
              <span
                className="block h-full rounded"
                style={{ width: `${w}%`, background: i ? "#1677ff" : "#001e2d" }}
              />
            </span>
            <span className="h-3 rounded bg-[#cbd6e0]" />
          </div>
        ))}
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-[#f8fafc]/70 p-4">
        {compact ? (
          <Link
            href="/cadastro/gratis"
            className="flex min-h-11 items-center gap-2.5 text-base font-bold text-ink underline"
          >
            <Lock size={18} aria-hidden />
            Crie sua conta grátis para ver
          </Link>
        ) : (
          <div className="flex w-full max-w-[460px] flex-col items-center gap-2.5 rounded-[18px] border border-line bg-white p-7 text-center shadow-[0_16px_40px_-12px_rgb(0_30_45/0.3)]">
            <span className="grid size-12 place-items-center rounded-full bg-tint text-[#084aa8]">
              <Lock size={22} aria-hidden />
            </span>
            <p className="text-[22px] leading-tight font-extrabold">
              Veja em que {name} gasta e quanto fica na cidade
            </p>
            <p className="text-[15px] text-muted-foreground">
              Crie sua conta grátis com o seu município. Leva menos de 1
              minuto, sem documentos.
            </p>
            <Link href="/cadastro/gratis" className="ds-btn ds-btn-primary mt-1.5">
              Criar conta grátis
            </Link>
            <Link
              href="/login?next=/"
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline"
            >
              Já tenho conta
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
