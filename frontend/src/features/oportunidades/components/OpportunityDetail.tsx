"use client";
import Link from "next/link";
import { ArrowLeft, Check, ExternalLink, FileText, Minus } from "lucide-react";
import { env } from "@/shared/config/env";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import { Panel } from "@/features/analytics/components/gestor/ui";
import { useDemoStore } from "@/features/empresa/store";
import { useOpportunities, useSaved } from "../hooks";
import { brl, deadline, fullDate, place } from "../format";
import { CompatBadge, FollowButton } from "./OpportunityCard";

// Requisitos que o Atlas já conferiu no cadastro da empresa.
const CHECKED_AT_SIGNUP = /habilita|regularidade|fiscal|trabalhista/i;

function DemoOpportunityDetail({ id }: { id: string }) {
  const query = useOpportunities();
  const { saved, toggle, pending } = useSaved();
  const validated = useDemoStore((s) => s.validation === "validado");

  const back = (
    <Link
      href="/empresa/oportunidades"
      className="inline-flex min-h-11 items-center gap-2 self-start text-[15px] font-semibold text-ink underline-offset-4 hover:underline"
    >
      <ArrowLeft size={18} aria-hidden />
      Oportunidades
    </Link>
  );

  if (query.isPending)
    return (
      <div className="grid gap-4" role="status" aria-label="Carregando oportunidade">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-white" />
        <div className="h-40 animate-pulse rounded-2xl bg-white" />
        <div className="h-64 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  if (query.isError)
    return (
      <div className="grid gap-4">
        {back}
        <div role="alert" className="rounded-2xl border border-line bg-white p-6 text-[15px]">
          <p className="font-semibold">Não foi possível carregar a oportunidade.</p>
          <button type="button" className="ds-btn ds-btn-outline mt-4" onClick={() => void query.refetch()}>
            Tentar novamente
          </button>
        </div>
      </div>
    );

  const o = query.data.find((x) => x.id === id);
  if (!o)
    return (
      <div className="grid gap-4">
        {back}
        <div role="status" className="rounded-2xl border border-line bg-white p-6">
          <p className="text-lg font-bold">Oportunidade não encontrada</p>
          <p className="mt-1 text-[15px] text-muted-foreground">
            O registro pode ter sido retirado pelo órgão. Volte à lista de oportunidades.
          </p>
        </div>
      </div>
    );

  const d = deadline(o);
  const isSaved = saved.includes(o.id);
  const facts: [string, string][] = [
    ["Valor estimado", brl(o.value)],
    ["Abertura das propostas", fullDate(o.opening)],
    ["Publicação", fullDate(o.published)],
    ["Modalidade", o.modality],
    ["Categoria", o.category],
    ["Fonte", o.source ?? "—"],
  ];

  return (
    <div className="grid gap-6">
      {back}

      <header className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${d.closed ? "bg-[#eef2f6] text-[#3d5466]" : "bg-[#e8f1ff] text-[#0b4fb3]"}`}
          >
            {d.closed ? "Encerrada" : o.status}
          </span>
          <CompatBadge o={o} />
        </div>
        <div>
          <p className="text-[15px] text-muted-foreground">
            {o.number} · {o.modality}
          </p>
          <h1 className="mt-1 text-[26px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
            {o.title}
          </h1>
          <p className="mt-1 text-[17px] text-[#22394a]">
            {o.agency} · {place(o)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <FollowButton saved={isSaved} onToggle={() => toggle(o.id)} pending={pending} title={o.title} />
          {o.sourceUrl && (
            <a
              href={o.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#a9b8c6] bg-white px-4 text-[15px] font-semibold text-ink hover:border-ink"
            >
              Ver no portal de origem
              <ExternalLink size={16} aria-hidden />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          )}
          <span className={`text-[15px] ${d.urgent ? "font-bold text-[#6b4e00]" : "text-muted-foreground"}`}>
            {d.text}
          </span>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6">
          {o.compatibility && o.reason && (
            <Panel id="t-porque" title="Por que combina com sua empresa">
              <p className="text-[17px] text-[#22394a]">{o.reason}</p>
            </Panel>
          )}

          <Panel
            id="t-requisitos"
            title="O que é preciso para participar"
            description="Comparado com o que foi verificado no seu cadastro"
          >
            <ul className="flex flex-col divide-y divide-[#eef2f6]">
              {o.requirements.map((r) => {
                const checked = validated && CHECKED_AT_SIGNUP.test(r);
                return (
                  <li key={r} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span
                      aria-hidden
                      className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${checked ? "bg-[#e7f5ee] text-[#17603f]" : "bg-[#eef2f6] text-[#3d5466]"}`}
                    >
                      {checked ? <Check size={16} /> : <Minus size={16} />}
                    </span>
                    <span>
                      <span className="block text-[15px] font-bold">{r}</span>
                      <span className="block text-sm text-muted-foreground">
                        {checked
                          ? "Verificado no seu cadastro"
                          : CHECKED_AT_SIGNUP.test(r)
                            ? "Será verificado quando o cadastro for validado"
                            : "Preparado por você, conforme o edital"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel id="t-sobre" title="Sobre a contratação">
            <p className="text-[15px] leading-relaxed text-[#22394a]">{o.description}</p>
          </Panel>

          {o.items.length > 0 && (
            <Panel id="t-itens" title="Itens">
              <table className="w-full border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-line text-sm text-muted-foreground">
                    <th scope="col" className="py-2.5 pr-4 font-semibold">Item</th>
                    <th scope="col" className="py-2.5 text-right font-semibold">Quantidade</th>
                  </tr>
                </thead>
                <tbody>
                  {o.items.map((it) => (
                    <tr key={it.name} className="border-b border-[#eef2f6] last:border-0">
                      <td className="py-3 pr-4">{it.name}</td>
                      <td className="py-3 text-right whitespace-nowrap tabular-nums">
                        {it.quantity.toLocaleString("pt-BR")} {it.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}
        </div>

        <aside className="grid gap-6">
          <Panel id="t-resumo" title="Resumo">
            <dl className="flex flex-col divide-y divide-[#eef2f6]">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                  <dt className="text-[15px] text-muted-foreground">{k}</dt>
                  <dd className="text-right text-[15px] font-bold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel id="t-linha" title="Linha do tempo">
            <ol className="relative flex flex-col gap-5 border-l-2 border-[#dce5ed] pl-6">
              <li className="relative">
                <span aria-hidden className="absolute top-1 -left-[33px] size-4 rounded-full border-2 border-[#17603f] bg-[#17603f]" />
                <p className="text-[15px] font-bold">Publicado</p>
                <p className="text-sm text-muted-foreground">{fullDate(o.published)}</p>
              </li>
              <li className="relative">
                <span
                  aria-hidden
                  className={`absolute top-1 -left-[33px] size-4 rounded-full border-2 ${d.closed ? "border-[#17603f] bg-[#17603f]" : "border-[#6b4e00] bg-white"}`}
                />
                <p className="text-[15px] font-bold">Envio de propostas até</p>
                <p className={`text-sm ${d.urgent ? "font-bold text-[#6b4e00]" : "text-muted-foreground"}`}>
                  {fullDate(o.opening)}
                  {!d.closed && ` · ${d.days === 0 ? "hoje" : d.days === 1 ? "amanhã" : `em ${d.days} dias`}`}
                </p>
              </li>
              <li className="relative">
                <span aria-hidden className="absolute top-1 -left-[33px] size-4 rounded-full border-2 border-[#c9d5e0] bg-white" />
                <p className="text-[15px] font-bold">Resultado</p>
                <p className="text-sm text-muted-foreground">Data definida pelo órgão</p>
              </li>
            </ol>
          </Panel>

          <Panel id="t-docs" title="Documentos do processo">
            <ul className="flex flex-col gap-2">
              {o.documents.map((doc) => (
                <li key={doc.name}>
                  {doc.url ? (
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-ink underline underline-offset-4"
                    >
                      <FileText size={18} aria-hidden />
                      {doc.name}
                    </a>
                  ) : (
                    <span className="inline-flex min-h-11 items-center gap-2 text-[15px]">
                      <FileText size={18} aria-hidden className="text-muted-foreground" />
                      {doc.name}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {o.documents.some((doc) => !doc.url) && (
              <p className="text-sm text-muted-foreground">
                Os arquivos ficam no portal de origem ({o.source ?? "PNCP"}).
              </p>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}

export function OpportunityDetail({ id }: { id: string }) {
  if (!env.USE_MOCK_AUTH)
    return (
      <UnavailableFeature
        title="Oportunidade"
        description="Os detalhes aparecem aqui quando o serviço de licitações estiver disponível."
      />
    );
  return <DemoOpportunityDetail id={id} />;
}
