"use client";
import type { PublicFilters } from "../../public-contracts";
import { inPeriod, int, money, pct, titleCase } from "../../gestor-contracts";
import type { AlertaRecord } from "../../mais-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import { sizeMeta } from "../../sizes";
import { Loadable, Meter, Panel, Swatch } from "./ui";

// Painéis das análises que a API de dados já calculava e o Gestor ainda não mostrava.
// Cada um lê a sua análise com os mesmos filtros (município e período) do resto da tela.

const PORTES = ["ME", "EPP", "DEMAIS", "NÃO INFORMADO"];
const ordemPorte = (p: string | null) => {
  const i = PORTES.indexOf(p ?? "");
  return i === -1 ? PORTES.length : i;
};
const isMpe = (p: string | null) => p === "ME" || p === "EPP";
const COR_MPE = "#1677ff";
const share = (parte: number, total: number) => (total > 0 ? (parte / total) * 100 : 0);

/** Pago ÷ empenhado e estornos, por porte. */
export function ExecucaoPorPortePanel({ filters }: { filters: PublicFilters }) {
  const execucao = useGestorQuery("execucao", filters);
  const estornos = useGestorQuery("estornos", filters);
  const estornoDe = new Map((estornos.data ?? []).map((r) => [r.grupo, r]));

  return (
    <Panel
      id="t-execucao"
      title="Quanto do empenhado foi pago"
      description={`Pago ÷ empenhado de cada porte ${inPeriod(filters)}, e quanto voltou em estornos.`}
    >
      <Loadable query={execucao} label="o pago e o empenhado" isEmpty={(d) => d.length === 0} height="h-56">
        {(rows) => (
          <ul className="flex flex-col gap-4">
            {[...rows]
              .sort((a, b) => ordemPorte(a.grupo) - ordemPorte(b.grupo))
              .map((r) => {
                const porte = sizeMeta(r.grupo);
                const est = estornoDe.get(r.grupo);
                return (
                  <li key={r.grupo} className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <Swatch color={porte.color} />
                        {porte.short}
                      </span>
                      <span className="font-bold tabular-nums">
                        {r.taxa_execucao == null ? "—" : pct(r.taxa_execucao)}
                      </span>
                    </div>
                    <Meter
                      value={r.taxa_execucao ?? 0}
                      color={porte.color}
                      label={`${porte.short}: ${r.taxa_execucao == null ? "sem dado" : pct(r.taxa_execucao)} do empenhado foi pago`}
                    />
                    <p className="text-sm text-muted-foreground">
                      {r.valor_pago != null && r.valor_empenhado != null
                        ? `${money(r.valor_pago)} pagos de ${money(r.valor_empenhado)} empenhados`
                        : "Valores não informados"}
                      {est?.taxa_estorno != null &&
                        ` · estornos: ${pct(est.taxa_estorno)}${est.valor_estornado ? ` (${money(est.valor_estornado)})` : ""}`}
                    </p>
                  </li>
                );
              })}
          </ul>
        )}
      </Loadable>
    </Panel>
  );
}

/** Quantos fornecedores concentram o dinheiro, no geral e por natureza. */
export function ConcentracaoPanel({ filters }: { filters: PublicFilters }) {
  const query = useGestorQuery("concentracao", filters);
  return (
    <Panel
      id="t-concentracao"
      title="O dinheiro está concentrado em poucos fornecedores?"
      description={`Quanto os 10 maiores recebem e quantos fornecedores somam 80% do valor ${inPeriod(filters)}.`}
    >
      <Loadable query={query} label="a concentração" isEmpty={(d) => d.length === 0} height="h-64">
        {(rows) => {
          const geral = rows.find((r) => r.grupo === "GERAL");
          const naturezas = rows
            .filter((r) => r.grupo !== "GERAL")
            .sort((a, b) => (b.percentual_top10 ?? 0) - (a.percentual_top10 ?? 0));
          return (
            <div className="flex flex-col gap-5">
              {geral && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-surface p-4">
                    <p className="text-sm text-muted-foreground">Os 10 maiores ficam com</p>
                    <p className="text-[28px] font-extrabold tabular-nums">
                      {geral.percentual_top10 == null ? "—" : pct(geral.percentual_top10)}
                    </p>
                    <p className="text-sm text-muted-foreground">do valor pago</p>
                  </div>
                  <div className="rounded-xl bg-surface p-4">
                    <p className="text-sm text-muted-foreground">80% do valor vai para</p>
                    <p className="text-[28px] font-extrabold tabular-nums">
                      {geral.cnpjs_para_80_percentual == null ? "—" : int(geral.cnpjs_para_80_percentual)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {geral.qtd_fornecedores == null
                        ? "fornecedores"
                        : `de ${int(geral.qtd_fornecedores)} fornecedores`}
                    </p>
                  </div>
                </div>
              )}
              {naturezas.length > 0 && (
                <ul className="flex flex-col gap-3">
                  {naturezas.map((r) => (
                    <li key={r.grupo} className="flex flex-col gap-1">
                      <div className="flex items-baseline justify-between gap-3 text-[15px]">
                        <span className="font-semibold">{r.grupo}</span>
                        <span className="shrink-0 tabular-nums">
                          {r.percentual_top10 == null ? "—" : `${pct(r.percentual_top10)} nos 10 maiores`}
                        </span>
                      </div>
                      <Meter
                        value={r.percentual_top10 ?? 0}
                        color={COR_MPE}
                        label={`${r.grupo}: os 10 maiores ficam com ${r.percentual_top10 == null ? "sem dado" : pct(r.percentual_top10)}`}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        }}
      </Loadable>
    </Panel>
  );
}

/** Empenhos por faixa de valor, com a parte das MPEs. */
export function FaixasValorPanel({ filters }: { filters: PublicFilters }) {
  const query = useGestorQuery("faixas", filters);
  return (
    <Panel
      id="t-faixas"
      title="Compras por faixa de valor"
      description="Até R$ 80 mil a lei permite licitação só para ME e EPP. A barra é a parte das MPEs em cada faixa."
    >
      <Loadable query={query} label="as faixas de valor" isEmpty={(d) => d.length === 0} height="h-56">
        {(rows) => {
          const faixas = [...new Set(rows.map((r) => r.faixa))].map((faixa) => {
            const da = rows.filter((r) => r.faixa === faixa);
            const total = da.reduce((s, r) => s + (r.valor_pago ?? 0), 0);
            const mpe = da.filter((r) => isMpe(r.porte)).reduce((s, r) => s + (r.valor_pago ?? 0), 0);
            const empenhos = da.reduce((s, r) => s + (r.qtd_empenhos ?? 0), 0);
            return { faixa, total, parte: share(mpe, total), empenhos, ate80: da.some((r) => r.ate_80_mil) };
          });
          return (
            <ul className="flex flex-col gap-4">
              {faixas.map((f) => (
                <li key={f.faixa} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold">
                      {f.faixa}
                      {f.ate80 && (
                        <span className="ml-2 rounded-full bg-success-tint px-2 py-0.5 text-sm font-semibold text-success">
                          pode ser exclusiva
                        </span>
                      )}
                    </span>
                    <span className="font-bold tabular-nums">{pct(f.parte)}</span>
                  </div>
                  <Meter value={f.parte} color={COR_MPE} label={`${f.faixa}: ${pct(f.parte)} para MPEs`} />
                  <p className="text-sm text-muted-foreground">
                    {money(f.total)} pagos · {int(f.empenhos)} empenhos
                  </p>
                </li>
              ))}
            </ul>
          );
        }}
      </Loadable>
    </Panel>
  );
}

/** Divisões da CNAE dos fornecedores que mais recebem. */
export function SetorPanel({ filters }: { filters: PublicFilters }) {
  const query = useGestorQuery("setor", filters);
  return (
    <Panel
      id="t-setor"
      title="De que setor são os fornecedores"
      description={`As 10 atividades (CNAE) que mais receberam ${inPeriod(filters)} e quanto disso foi para MPEs.`}
    >
      <Loadable query={query} label="os setores" isEmpty={(d) => d.length === 0} height="h-72">
        {(rows) => {
          const porDivisao = new Map<string, { nome: string; total: number; mpe: number }>();
          for (const r of rows) {
            const chave = r.cnae_divisao ?? "?";
            const atual = porDivisao.get(chave) ?? { nome: r.nome_divisao ?? "Não informado", total: 0, mpe: 0 };
            atual.total += r.valor_pago ?? 0;
            if (isMpe(r.porte)) atual.mpe += r.valor_pago ?? 0;
            porDivisao.set(chave, atual);
          }
          const top = [...porDivisao.values()].sort((a, b) => b.total - a.total).slice(0, 10);
          return (
            <ul className="flex flex-col gap-3">
              {top.map((s) => {
                const parte = share(s.mpe, s.total);
                return (
                  <li key={s.nome} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-[15px]">
                      <span className="font-semibold">{s.nome}</span>
                      <span className="shrink-0 tabular-nums">{money(s.total)}</span>
                    </div>
                    <Meter value={parte} color={COR_MPE} label={`${s.nome}: ${pct(parte)} para MPEs`} />
                    <p className="text-sm text-muted-foreground">{pct(parte)} para micro e pequenas</p>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </Loadable>
    </Panel>
  );
}

/** Idade, Simples e MEI das MPEs que receberam. */
export function PerfilMpePanel({ filters }: { filters: PublicFilters }) {
  const query = useGestorQuery("perfilMpe", filters);
  const ORDEM_IDADE = ["Menos de 1 ano", "1 a 3 anos", "3 a 5 anos", "5 a 10 anos", "Mais de 10 anos", "Não informado"];
  return (
    <Panel
      id="t-perfil-mpe"
      title="Quem são as micro e pequenas que recebem"
      description={`Há quanto tempo existem, quantas são do Simples e quantas são MEI ${inPeriod(filters)}.`}
    >
      <Loadable query={query} label="o perfil das MPEs" isEmpty={(d) => d.length === 0} height="h-64">
        {(rows) => {
          const de = (dim: string, cat: string) =>
            rows.find((r) => r.dimensao === dim && r.categoria === cat)?.percentual_fornecedores ?? null;
          const idade = rows
            .filter((r) => r.dimensao === "idade")
            .sort((a, b) => ORDEM_IDADE.indexOf(a.categoria) - ORDEM_IDADE.indexOf(b.categoria));
          const simples = de("simples", "Sim");
          const mei = de("mei", "Sim");
          return (
            <div className="flex flex-col gap-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-surface p-4">
                  <p className="text-sm text-muted-foreground">No Simples Nacional</p>
                  <p className="text-[28px] font-extrabold tabular-nums">{simples == null ? "—" : pct(simples)}</p>
                </div>
                <div className="rounded-xl bg-surface p-4">
                  <p className="text-sm text-muted-foreground">São MEI</p>
                  <p className="text-[28px] font-extrabold tabular-nums">{mei == null ? "—" : pct(mei)}</p>
                </div>
              </div>
              <div>
                <p className="mb-2 text-[15px] font-semibold">Idade da empresa ao receber o primeiro pagamento</p>
                <ul className="flex flex-col gap-2.5">
                  {idade.map((r) => (
                    <li key={r.categoria} className="flex items-center gap-3">
                      <span className="w-32 shrink-0 text-[15px]">{r.categoria}</span>
                      <div className="flex-1">
                        <Meter value={r.percentual_fornecedores ?? 0} color={COR_MPE} label={`${r.categoria}: ${pct(r.percentual_fornecedores ?? 0)}`} />
                      </div>
                      <span className="w-14 shrink-0 text-right font-semibold tabular-nums">
                        {r.percentual_fornecedores == null ? "—" : pct(r.percentual_fornecedores)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        }}
      </Loadable>
    </Panel>
  );
}

/** Saúde, educação, obras...: quanto cada área pagou e a parte das MPEs. */
export function FuncaoPanel({ filters }: { filters: PublicFilters }) {
  const query = useGestorQuery("funcao", filters);
  return (
    <Panel
      id="t-funcao"
      title="Em que área de governo o dinheiro foi gasto"
      description={`As 10 funções de governo que mais pagaram ${inPeriod(filters)} e a parte que foi para MPEs.`}
    >
      <Loadable query={query} label="as áreas de governo" isEmpty={(d) => d.length === 0} height="h-72">
        {(rows) => (
          <ul className="flex flex-col gap-3">
            {[...rows]
              .sort((a, b) => (b.valor_pago ?? 0) - (a.valor_pago ?? 0))
              .slice(0, 10)
              .map((r) => (
                <li key={r.funcao ?? "?"} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-3 text-[15px]">
                    <span className="font-semibold">{r.funcao ?? "Não informada"}</span>
                    <span className="shrink-0 tabular-nums">{r.valor_pago == null ? "—" : money(r.valor_pago)}</span>
                  </div>
                  <Meter value={r.share_mpe ?? 0} color={COR_MPE} label={`${r.funcao}: ${r.share_mpe == null ? "sem dado" : pct(r.share_mpe)} para MPEs`} />
                  <p className="text-sm text-muted-foreground">
                    {r.share_mpe == null ? "Sem dado de porte" : `${pct(r.share_mpe)} para micro e pequenas`}
                  </p>
                </li>
              ))}
          </ul>
        )}
      </Loadable>
    </Panel>
  );
}

/** Fornecedores novos e os que voltaram, no último ano do período. */
export function NovosFornecedoresPanel({ filters }: { filters: PublicFilters }) {
  const query = useGestorQuery("novos", filters);
  return (
    <Panel
      id="t-novos"
      title="Fornecedores novos e os que voltaram"
      description="No último ano do período: quantos receberam pela primeira vez e quantos do ano anterior continuaram."
    >
      <Loadable query={query} label="os fornecedores novos" isEmpty={(d) => d.length === 0} height="h-56">
        {(rows) => {
          const ano = Math.max(...rows.map((r) => r.ano));
          const doAno = rows
            .filter((r) => r.ano === ano && r.porte !== "NÃO INFORMADO")
            .sort((a, b) => ordemPorte(a.porte) - ordemPorte(b.porte));
          return (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">Em {ano}</p>
              <ul className="flex flex-col gap-4">
                {doAno.map((r) => {
                  const porte = sizeMeta(r.porte ?? "NÃO INFORMADO");
                  return (
                    <li key={r.porte ?? "?"} className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <Swatch color={porte.color} />
                          {porte.short}
                        </span>
                        <span className="text-[15px] tabular-nums">
                          <b>{r.novos == null ? "—" : int(r.novos)}</b> novos
                        </span>
                      </div>
                      <Meter
                        value={r.taxa_retencao ?? 0}
                        color={porte.color}
                        label={`${porte.short}: ${r.taxa_retencao == null ? "sem dado" : pct(r.taxa_retencao)} voltaram`}
                      />
                      <p className="text-sm text-muted-foreground">
                        {r.taxa_retencao == null
                          ? "Sem ano anterior para comparar"
                          : `${pct(r.taxa_retencao)} dos fornecedores do ano anterior voltaram a receber`}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        }}
      </Loadable>
    </Panel>
  );
}

/** Peso de cada trimestre nos pagamentos de cada porte. */
export function SazonalidadePanel({ filters }: { filters: PublicFilters }) {
  const query = useGestorQuery("sazonalidade", filters);
  return (
    <Panel
      id="t-sazonalidade"
      title="Em que época do ano a prefeitura paga"
      description="Quanto de cada porte foi pago em cada trimestre. Com o ano ainda em curso, os últimos trimestres aparecem menores."
    >
      <Loadable query={query} label="os pagamentos por trimestre" isEmpty={(d) => d.length === 0} height="h-56">
        {(rows) => {
          const portes = [...new Set(rows.map((r) => r.porte))]
            .filter((p) => p !== "NÃO INFORMADO")
            .sort((a, b) => ordemPorte(a) - ordemPorte(b));
          return (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-left text-[15px]">
                <caption className="sr-only">Parte de cada porte paga em cada trimestre</caption>
                <thead>
                  <tr className="border-b border-line text-sm text-muted-foreground">
                    <th scope="col" className="py-2.5 pr-3 font-semibold">Porte</th>
                    {[1, 2, 3, 4].map((t) => (
                      <th key={t} scope="col" className="py-2.5 pr-3 text-right font-semibold">{t}º tri</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {portes.map((p) => {
                    const porte = sizeMeta(p ?? "NÃO INFORMADO");
                    const valores = [1, 2, 3, 4].map(
                      (t) => rows.find((r) => r.porte === p && r.trimestre === t)?.percentual_no_porte ?? null,
                    );
                    const maior = Math.max(...valores.map((v) => v ?? 0));
                    return (
                      <tr key={p ?? "?"} className="border-b border-line-soft last:border-0">
                        <th scope="row" className="py-3 pr-3 font-semibold">
                          <span className="flex items-center gap-1.5">
                            <Swatch color={porte.color} />
                            {porte.short}
                          </span>
                        </th>
                        {valores.map((v, i) => (
                          <td
                            key={i}
                            className={`py-3 pr-3 text-right tabular-nums ${v != null && v === maior ? "font-extrabold" : ""}`}
                          >
                            {v == null ? "—" : pct(v)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        }}
      </Loadable>
    </Panel>
  );
}

const TIPO_ALERTA: Record<string, string> = {
  situacao_cadastral_atual_nao_ativa: "CNPJ hoje não está ativo",
  empresa_aberta_apos_empenho: "Empresa aberta depois do empenho",
};
const tipoAlerta = (t: string) => TIPO_ALERTA[t] ?? titleCase(t.replace(/_/g, " "));
const cnpjFmt = (c: string | null) =>
  c && /^\d{14}$/.test(c) ? c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : (c ?? "");

/** Indícios para revisão humana: nunca conclusões. */
export function AlertasPanel({ filters }: { filters: PublicFilters }) {
  const query = useGestorQuery("alertas", filters);
  return (
    <Panel
      id="t-alertas"
      title="Pagamentos para revisar"
      description="Indícios, não conclusões: a situação do CNPJ é a de hoje, não a da data do pagamento. Vale conferir caso a caso."
    >
      <Loadable
        query={query}
        label="os indícios para revisão"
        isEmpty={(d) => d.length === 0}
        emptyText="Nenhum indício para revisar neste município e período."
        height="h-56"
      >
        {(rows) => {
          const porTipo = new Map<string, number>();
          rows.forEach((r) => porTipo.set(r.tipo, (porTipo.get(r.tipo) ?? 0) + 1));
          const maiores: AlertaRecord[] = [...rows]
            .sort((a, b) => (b.valor_pago ?? 0) - (a.valor_pago ?? 0))
            .slice(0, 10);
          return (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap gap-2">
                {[...porTipo.entries()].map(([tipo, n]) => (
                  <span key={tipo} className="rounded-full bg-warning-tint px-3 py-1 text-[15px] font-semibold text-warning">
                    {tipoAlerta(tipo)}: {int(n)}
                  </span>
                ))}
              </div>
              <ol className="flex flex-col divide-y divide-line-soft">
                {maiores.map((r, i) => (
                  <li key={(r.cnpj ?? "") + r.tipo + i} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold break-words">
                        {r.razao_social ? titleCase(r.razao_social) : "Não informado"}
                      </p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {cnpjFmt(r.cnpj)} · {tipoAlerta(r.tipo)}
                        {r.situacao_cadastral && ` (${titleCase(r.situacao_cadastral)})`}
                        {r.qtd_pagamentos != null && ` · ${int(r.qtd_pagamentos)} pagamentos`}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {r.valor_pago == null ? "—" : money(r.valor_pago)}
                    </span>
                  </li>
                ))}
              </ol>
              {rows.length > maiores.length && (
                <p className="text-sm text-muted-foreground">
                  Mostrando os {maiores.length} de maior valor, de {int(rows.length)} indícios.
                </p>
              )}
            </div>
          );
        }}
      </Loadable>
    </Panel>
  );
}
