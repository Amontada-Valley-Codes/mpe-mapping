"use client";
import { useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search } from "lucide-react";
import {
  getMunicipalities,
  type ApiResult,
} from "@/features/analytics/api/live";
import {
  getPublicLocalShare,
  getPublicSizeValues,
  getPublicYears,
} from "@/features/analytics/api/public";
import {
  money,
  pct,
  sameName,
  sizeShares,
  titleCase,
  yearLabel,
} from "@/features/analytics/gestor-contracts";
import { sizeMeta, sortSizes } from "@/features/analytics/sizes";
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
  const local = useQuery({
    ...opts,
    enabled: !!code && !!refYear,
    queryKey: ["atlas-public", "local", filters, mun?.name],
    queryFn: () => unwrap(getPublicLocalShare(filters, mun!.name)),
  });

  const shares = values.data ? sizeShares(sortSizes(values.data)) : [];
  const share = (label: string) => shares.find((s) => s.label === label)?.share;
  const me = share("ME");
  const epp = share("EPP");
  const lastTwo = withData.slice(-2);
  const max = Math.max(...lastTwo.map((r) => r.valor_total ?? 0), 1);

  const loadingYears = munQuery.isPending || years.isPending;
  const failed = munQuery.isError || years.isError;
  const noData = years.isSuccess && !ref;
  const name = mun?.name ?? "seu município";
  const dash = loadingYears ? "…" : "—";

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
                  placeholder="Digite o município"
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
                  className="min-w-0 flex-1 bg-transparent text-[17px] text-white outline-none sm:text-[19px] placeholder:text-[#9fb6c7]"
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
                  className="font-semibold underline focus-visible:outline-[#8fbfff]"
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
              className="relative mx-3 -mt-10 overflow-hidden rounded-[18px] border border-white/15 bg-ink shadow-[0_30px_60px_-28px_rgba(0,0,0,0.7)] lg:absolute lg:right-7 lg:bottom-0 lg:-left-8 lg:mx-0 lg:mt-0"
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
                <span className="text-sm text-[#a9c1d3]">Fonte: TCE-CE</span>
              </div>
              <dl className="grid sm:grid-cols-3">
                {[
                  {
                    k: "Compras no ano",
                    v: ref ? money(ref.valor_total ?? 0) : dash,
                    c: "text-white",
                  },
                  {
                    k: "Microempresas",
                    v: me != null ? pct(me) : values.isLoading ? "…" : "—",
                    c: "text-[#8fbfff]",
                  },
                  {
                    k: "Empresa de pequeno porte",
                    v: epp != null ? pct(epp) : values.isLoading ? "…" : "—",
                    c: "text-[#6fd6dc]",
                  },
                ].map((x, i) => (
                  <div
                    key={x.k}
                    className={`flex items-baseline justify-between gap-3 px-5 py-3 sm:flex-col sm:items-start sm:gap-0.5 sm:py-4 ${i < 2 ? "border-b border-white/10 sm:border-r sm:border-b-0" : ""}`}
                  >
                    <dt
                      className={`text-sm font-semibold ${i === 0 ? "text-[#a9c1d3]" : x.c}`}
                    >
                      {x.k}
                    </dt>
                    <dd
                      className={`text-[26px] leading-tight font-extrabold tracking-[-0.03em] tabular-nums sm:text-[30px] ${x.c}`}
                    >
                      {x.v}
                    </dd>
                  </div>
                ))}
              </dl>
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
            <strong className="text-ink">TCE-CE</strong> · despesas empenhadas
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
                Três perguntas sobre {name}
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
                className="font-semibold underline"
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
                titulo="Quanto a prefeitura compra?"
                texto={
                  ref ? (
                    <>
                      Em {refYear}, foram{" "}
                      <strong className="text-ink">
                        {money(ref.valor_total ?? 0)}
                      </strong>{" "}
                      em despesas empenhadas
                      {ref.quantidade_licitacoes
                        ? `, em ${ref.quantidade_licitacoes.toLocaleString("pt-BR")} licitações`
                        : ""}
                      .
                    </>
                  ) : (
                    "Carregando…"
                  )
                }
              >
                <div
                  aria-hidden
                  className="grid h-[120px] grid-cols-[repeat(2,minmax(0,160px))] items-end gap-6"
                >
                  {lastTwo.map((r) => (
                    <div
                      key={r.ano}
                      className="flex h-full flex-col justify-end gap-1.5"
                    >
                      <span className="text-center text-[15px] font-bold tabular-nums">
                        {money(r.valor_total ?? 0)}
                      </span>
                      <div
                        className="rounded-t"
                        style={{
                          height: `${Math.max(4, Math.round(((r.valor_total ?? 0) / max) * 64))}px`,
                          background: r.ano === refYear ? "#001e2d" : "#b9c7d4",
                        }}
                      />
                      <span className="text-center text-sm text-[#3d5466]">
                        {yearLabel(r.ano)}
                      </span>
                    </div>
                  ))}
                </div>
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
                    "Carregando…"
                  )
                }
              >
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
              </Fato>

              <Fato
                n="03"
                titulo="Quanto fica na cidade?"
                texto={
                  local.data != null ? (
                    <>
                      <strong className="text-ink">{pct(local.data)}</strong>{" "}
                      foi pago a fornecedores do próprio município.
                    </>
                  ) : local.isError ? (
                    "Não foi possível carregar a origem dos fornecedores."
                  ) : local.isSuccess ? (
                    "Não há dados de origem dos fornecedores para este ano."
                  ) : (
                    "Carregando…"
                  )
                }
              >
                <div className="flex flex-col gap-2.5">
                  <div
                    aria-hidden
                    className="h-9 overflow-hidden rounded-lg bg-[#e6ecf2]"
                  >
                    <div
                      className="h-full bg-ink"
                      style={{ width: `${local.data ?? 0}%` }}
                    />
                  </div>
                  <span className="text-[15px] text-[#3d5466]">
                    O restante foi para empresas de outras cidades e estados.
                  </span>
                </div>
              </Fato>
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
  children,
}: {
  n: string;
  titulo: string;
  texto: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className="grid items-center gap-x-10 gap-y-4 border-b border-line py-8 md:grid-cols-[56px_minmax(0,1fr)_minmax(0,1.1fr)]">
      <span aria-hidden className="text-lg font-extrabold text-[#8fa3b6]">
        {n}
      </span>
      <div>
        <h3 className="mb-1.5 text-[22px] font-extrabold">{titulo}</h3>
        <p className="text-[17px] text-[#22394a]">{texto}</p>
      </div>
      {children}
    </li>
  );
}
