"use client";
import { env } from "@/shared/config/env";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  FileText,
  Check,
} from "lucide-react";
import { useOpportunities, useSaved } from "../hooks";
import { Feedback, PageSkeleton } from "@/shared/components/Feedback";
import { Button } from "@/shared/ui/button";
import { currency, dateLabel } from "@/shared/config/product";
function DemoOpportunityDetail({ id }: { id: string }) {
  const query = useOpportunities();
  const { saved, toggle, pending } = useSaved();
  if (query.isPending) return <PageSkeleton />;
  if (query.isError)
    return (
      <Feedback
        error
        title="Falha ao carregar a oportunidade"
        description="Tente carregar os dados novamente."
        retry={() => void query.refetch()}
      />
    );
  const o = query.data.find((x) => x.id === id);
  if (!o)
    return (
      <Feedback
        title="Oportunidade não encontrada"
        description="O registro pode ter sido removido. Volte à lista de oportunidades."
      />
    );
  return (
    <>
      <Link
        className="mb-7 inline-flex items-center gap-2 text-xs text-slate-500"
        href="/empresa/oportunidades"
      >
        <ArrowLeft size={14} />
        Todas as oportunidades
      </Link>
      <div className="detail-masthead">
        <div>
          <p className="eyebrow">
            {o.number} <span className="text-slate-300">/</span> {o.modality}
          </p>
          <h1>{o.title}</h1>
          <p className="mt-5 text-sm text-slate-500">
            {o.agency} · {o.city}/{o.state}
          </p>
        </div>
        <Button
          className="h-10"
          disabled={pending}
          onClick={() => toggle(o.id)}
          variant={saved.includes(o.id) ? "outline" : "default"}
        >
          <Bookmark size={15} />
          {saved.includes(o.id) ? "Acompanhando" : "Acompanhar oportunidade"}
        </Button>
      </div>
      <div className="detail-keyfacts">
        <div>
          <p>VALOR ESTIMADO</p>
          <strong>{currency(o.value)}</strong>
        </div>
        <div>
          <p>ABERTURA DAS PROPOSTAS</p>
          <strong>{dateLabel(o.opening)}</strong>
        </div>
        <div>
          <p>SITUAÇÃO</p>
          <strong className="text-emerald-700">{o.status}</strong>
        </div>
      </div>
      <div className="grid gap-10 lg:grid-cols-[1fr_300px]">
        <div>
          <section className="mb-10">
            <p className="editorial-label">01 / ENTENDA A OPORTUNIDADE</p>
            <h2 className="my-4 text-xl font-medium">
              O que está sendo contratado?
            </h2>
            <p className="text-sm leading-8 text-slate-600">{o.description}</p>
          </section>
          <section className="mb-10">
            <p className="editorial-label">02 / ESCOPO</p>
            <h2 className="my-4 text-xl font-medium">Itens da contratação</h2>
            <div className="panel overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Descrição</th>
                    <th>Quantidade</th>
                    <th>Unidade</th>
                  </tr>
                </thead>
                <tbody>
                  {o.items.map((item, i) => (
                    <tr key={i}>
                      <td>{item.name}</td>
                      <td>{item.quantity}</td>
                      <td>{item.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <p className="editorial-label">03 / PREPARE SUA EMPRESA</p>
            <h2 className="my-4 text-xl font-medium">
              Requisitos de participação
            </h2>
            <ul className="space-y-4">
              {o.requirements.map((r) => (
                <li key={r} className="flex gap-3 text-sm text-slate-600">
                  <Check size={17} className="shrink-0 text-blue-600" />
                  {r}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="space-y-8">
          <div className="border-l-2 border-blue-500 bg-blue-50 p-5">
            <p className="text-xs font-semibold text-blue-700">
              {o.compatibility
                ? o.compatibility === "Alta"
                  ? "Alta compatibilidade"
                  : "Compatível com sua empresa"
                : "Compatibilidade não informada"}
            </p>
            <p className="mt-3 text-xs leading-6 text-slate-500">
              {o.reason ??
                "A análise de compatibilidade ainda não está disponível para este processo."}
            </p>
          </div>
          <div>
            <h2 className="panel-title mb-5">Linha do tempo</h2>
            <ol className="process-timeline">
              <li>
                <span />
                Publicação<small>{dateLabel(o.published)}</small>
              </li>
              <li>
                <span />
                Abertura<small>{dateLabel(o.opening)}</small>
              </li>
              <li>
                <span />
                Resultado<small>Aguardando informação</small>
              </li>
            </ol>
          </div>
          <div>
            <h2 className="panel-title mb-3">Documentos do processo</h2>
            {o.documents.map((d) => (
              <div
                key={d.name}
                className="flex items-center gap-3 border-b py-4 text-xs"
              >
                <FileText size={16} className="text-slate-400" />
                {d.url ? (
                  <a
                    className="text-blue-600"
                    href={d.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {d.name} ↗
                  </a>
                ) : (
                  <div>
                    {d.name}
                    <p className="mt-1 text-[10px] text-slate-400">
                      Não disponibilizado na demonstração
                    </p>
                  </div>
                )}
              </div>
            ))}
            {o.sourceUrl && (
              <a
                className="text-link mt-5"
                href={o.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Consultar fonte oficial
                <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
export function OpportunityDetail(
  props: React.ComponentProps<typeof DemoOpportunityDetail>,
) {
  if (!env.USE_MOCK_AUTH)
    return <UnavailableFeature title="Detalhes da oportunidade." />;
  return <DemoOpportunityDetail {...props} />;
}
