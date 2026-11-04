"use client";
import { useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { currency } from "@/shared/config/product";
import { companyName } from "../../company-name";
import {
  formatKpi,
  kpiPorChave,
  type KpiAtlas,
} from "../../execucao-contracts";
import {
  groupOrigin,
  int,
  localShare,
  money,
  natureName,
  pct,
  sizeShares,
  titleCase,
  topCities,
  yearLabel,
} from "../../gestor-contracts";
import { useAvailableYears, useGestorQuery } from "../../hooks/useGestorData";
import type { PublicFilters } from "../../public-contracts";
import { sizeMeta, sizeUnknown, sortSizes } from "../../sizes";
import { SizeUnknownNote } from "../SizeUnknownNote";
import { useGestorFilters } from "../GestorFiltersContext";
import type { PinnedCity } from "./MunicipalityMap";
import { Loadable, Meter } from "./ui";

/** Um bloco do resumo, com título e o próprio carregamento. */
function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <h4 className="text-[15px] font-bold">{title}</h4>
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-canvas px-3.5 py-3">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <p className="text-xl leading-tight font-extrabold tracking-[-0.01em] tabular-nums">
        {value}
      </p>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Linha com rótulo, valor e uma barra de 0 a 100%. */
function BarRow({
  label,
  share,
  value,
  color,
  note,
}: {
  label: ReactNode;
  share: number;
  value?: number;
  color: string;
  note?: string;
}) {
  return (
    <li className="flex flex-col gap-1.5">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px]">
        <span className="font-semibold">{label}</span>
        <span className="tabular-nums">
          <strong>{pct(share)}</strong>
          {value !== undefined && (
            <span className="text-muted-foreground" title={currency(value)}>
              {" "}
              · {money(value)}
            </span>
          )}
        </span>
      </p>
      <Meter value={share} color={color} />
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </li>
  );
}

const kpiValue = (k: KpiAtlas | null) => (k ? formatKpi(k) : "—");

/**
 * Resumo de um município: tudo o que o Gestor já tem por cidade, num lugar
 * só. Cada bloco carrega e falha sozinho; o botão leva à análise completa.
 */
export function MunicipalitySummary({
  city,
  period,
  onClose,
}: {
  city: PinnedCity;
  period: PublicFilters;
  onClose: () => void;
}) {
  const router = useRouter();
  const { filters, setFilters } = useGestorFilters();
  const f: PublicFilters = { ...period, municipality: city.code };

  const values = useGestorQuery("values", f);
  const companies = useGestorQuery("companies", f);
  const kinds = useGestorQuery("originKinds", f);
  const origin = useGestorQuery("origin", f);
  const nature = useGestorQuery("nature", f);
  const orgaos = useGestorQuery("orgaos", f);
  const fornecedores = useGestorQuery("fornecedores", f);
  const kpis = useGestorQuery("kpis", f);
  const years = useAvailableYears(city.code);

  const total = values.data?.reduce((s, r) => s + r.value, 0) ?? null;
  const local = kinds.data ? localShare(kinds.data) : null;
  const unknown = sizeUnknown(values.data);
  const prazo = kpiPorChave(kpis.data, "prazo_mediano_gap");

  // Ordena por porte (ME, EPP, demais...) antes de calcular os percentuais.
  const sizes = values.data
    ? sizeShares(sortSizes(values.data), companies.data)
    : [];
  const groups = kinds.data ? groupOrigin(kinds.data, city.label, true) : [];
  const cities = origin.data ? topCities(origin.data, 3) : null;
  const naturezas = nature.data
    ? [...nature.data]
        .filter((n) => n.valor_total > 0)
        .sort((a, b) => b.valor_total - a.valor_total)
        .slice(0, 4)
    : [];
  const annual = (years.data ?? []).filter((r) => (r.valor_total ?? 0) > 0);
  const maxYear = Math.max(0, ...annual.map((r) => r.valor_total ?? 0));

  return (
    <section
      aria-label={`Resumo de ${city.label}`}
      className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-xl leading-tight font-bold">
          Resumo de {city.label}
        </h3>
        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            className="ds-btn ds-btn-primary"
            onClick={() => {
              // O provedor dos filtros grava o recorte na URL quando ele muda.
              // Se isso acontecesse depois do push, a URL voltaria para o mapa
              // e o clique pareceria não fazer nada. Com flushSync a gravação
              // termina antes, e o push é sempre a última navegação.
              flushSync(() =>
                setFilters({ ...filters, ...period, municipality: city.code }),
              );
              router.push("/gestor/dashboard");
            }}
          >
            Ver análise completa
          </button>
          <button
            type="button"
            aria-label="Fechar o resumo"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-[10px] border border-[#a9b8c6] bg-white hover:border-ink hover:bg-canvas"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
      </div>

      {!city.data && (
        <p role="status" className="rounded-xl bg-canvas p-4 text-[15px]">
          Sem despesa paga em {city.label} neste período. Tente um período maior
          no filtro de cima.
        </p>
      )}

      {city.data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat
              label="Valor pago"
              value={
                <span title={total !== null ? currency(total) : undefined}>
                  {total !== null ? money(total) : money(city.data.value)}
                </span>
              }
              note="Compras de bens, serviços e obras"
            />
            <Stat
              label="Para micro e pequenas empresas"
              value={city.data.reliable ? pct(city.data.share) : "em consulta"}
              note={
                city.data.reliable
                  ? `${money(city.data.mpeValue)} do total`
                  : "O porte das empresas ainda está sendo consultado"
              }
            />
            <Stat
              label="Ficou na própria cidade"
              value={local !== null ? pct(local) : "—"}
              note="Pago a empresas sediadas aqui"
            />
            <Stat
              label="Prazo mediano de pagamento"
              value={kpiValue(prazo)}
              note="Do empenho ao pagamento"
            />
          </div>

          <Block title="Por porte da empresa">
            <Loadable
              query={values}
              label="o valor por porte"
              height="h-24"
              isEmpty={(rows) => rows.length === 0}
            >
              {() =>
                unknown ? (
                  <SizeUnknownNote rows={values.data} compact />
                ) : (
                  <ul className="flex flex-col gap-3.5">
                    {sizes.map((s) => (
                      <BarRow
                        key={s.label}
                        label={sizeMeta(s.label).label}
                        share={s.share}
                        value={s.value}
                        color={sizeMeta(s.label).color}
                        note={
                          s.companies != null && s.companies > 0
                            ? `${int(s.companies)} ${s.companies === 1 ? "empresa" : "empresas"}`
                            : undefined
                        }
                      />
                    ))}
                  </ul>
                )
              }
            </Loadable>
          </Block>

          <Block title="Para onde foi o dinheiro">
            <Loadable
              query={kinds}
              label="a origem dos fornecedores"
              height="h-24"
              isEmpty={(rows) => rows.length === 0}
            >
              {() => (
                <ul className="flex flex-col gap-3.5">
                  {groups.map((g) => (
                    <BarRow
                      key={g.key}
                      label={g.label}
                      share={g.share}
                      value={g.value}
                      color={g.color}
                    />
                  ))}
                </ul>
              )}
            </Loadable>
            {cities && cities.rows.length > 0 && (
              <p className="text-sm text-muted-foreground">
                Cidades que mais venderam para {city.label}:{" "}
                {cities.rows
                  .map((c) => `${titleCase(c.municipio)} (${pct(c.share)})`)
                  .join(", ")}
                .
              </p>
            )}
          </Block>

          <Block title="No que mais gastou">
            <Loadable
              query={nature}
              label="a natureza das despesas"
              height="h-24"
              isEmpty={(rows) => rows.length === 0}
            >
              {() => (
                <ul className="flex flex-col gap-3.5">
                  {naturezas.map((n) => (
                    <BarRow
                      key={String(n.codigo_natureza)}
                      label={natureName(n)}
                      share={n.percentual_total}
                      value={n.valor_total}
                      color="#1677ff"
                    />
                  ))}
                </ul>
              )}
            </Loadable>
          </Block>

          <Block title="Órgãos que mais gastaram">
            <Loadable
              query={orgaos}
              label="os órgãos"
              height="h-24"
              isEmpty={(rows) => rows.length === 0}
            >
              {(rows) => {
                const top = [...rows]
                  .sort((a, b) => b.valor_pago - a.valor_pago)
                  .slice(0, 3);
                const sum = rows.reduce((s, r) => s + r.valor_pago, 0);
                return (
                  <ul className="flex flex-col gap-3.5">
                    {top.map((o) => (
                      <BarRow
                        key={`${o.codigo_municipio}-${o.codigo_orgao}`}
                        label={titleCase(o.orgao ?? "Órgão não informado")}
                        share={sum > 0 ? (o.valor_pago / sum) * 100 : 0}
                        value={o.valor_pago}
                        color="#0c9aa3"
                      />
                    ))}
                  </ul>
                );
              }}
            </Loadable>
          </Block>

          <Block title="Quem mais recebeu">
            <Loadable
              query={fornecedores}
              label="os fornecedores"
              height="h-24"
              isEmpty={(rows) => rows.length === 0}
            >
              {(rows) => (
                <ol className="flex flex-col gap-2.5">
                  {rows.slice(0, 5).map((r, i) => (
                    <li
                      key={r.cnpj ?? i}
                      className="grid grid-cols-[24px_minmax(0,1fr)] gap-x-2 text-[15px]"
                    >
                      <span className="font-bold text-muted-foreground tabular-nums">
                        {i + 1}º
                      </span>
                      <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
                        <span className="font-semibold">
                          {companyName(r.razao_social)}
                        </span>
                        <span
                          className="tabular-nums"
                          title={currency(r.valor_pago)}
                        >
                          {money(r.valor_pago)}
                          {r.porte && r.porte !== "NÃO INFORMADO" && (
                            <span className="text-muted-foreground">
                              {" "}
                              · {sizeMeta(r.porte).short}
                            </span>
                          )}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Loadable>
          </Block>

          <Block title="Evolução do valor pago">
            <Loadable
              query={years}
              label="o valor pago por ano"
              height="h-24"
              isEmpty={() => annual.length === 0}
            >
              {() => (
                <ul className="flex flex-col gap-2.5">
                  {annual.map((r) => (
                    <li
                      key={r.ano}
                      className="grid grid-cols-[110px_minmax(0,1fr)_84px] items-center gap-x-3 text-[15px]"
                    >
                      <span className="font-semibold">{yearLabel(r.ano)}</span>
                      <Meter
                        value={
                          maxYear > 0
                            ? ((r.valor_total ?? 0) / maxYear) * 100
                            : 0
                        }
                        color="#1677ff"
                      />
                      <span
                        className="text-right tabular-nums"
                        title={currency(r.valor_total ?? 0)}
                      >
                        {money(r.valor_total ?? 0)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Loadable>
          </Block>

          <p className="text-sm text-muted-foreground">
            {kpis.data?.ressalva ??
              "Fonte: despesas pagas municipais (TCE-CE). O porte é o do cadastro atual das empresas."}
          </p>
        </>
      )}
    </section>
  );
}
