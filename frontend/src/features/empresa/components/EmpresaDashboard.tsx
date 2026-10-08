"use client";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import Link from "next/link";
import { ArrowUpRight, ArrowRight, ScanLine, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/shared/layouts/PageHeader";
import { Feedback, PageSkeleton } from "@/shared/components/Feedback";
import { useOpportunities, useSaved } from "@/features/oportunidades/hooks";
import { OpportunityRow } from "@/features/oportunidades/components/OpportunityRow";
import { useDemoStore } from "../store";
import { env } from "@/shared/config/env";
import { dateLabel } from "@/shared/config/product";
function DemoEmpresaDashboard() {
  const query = useOpportunities();
  const { saved } = useSaved();
  const name = useDemoStore((s) => s.profile.name);
  if (query.isPending) return <PageSkeleton />;
  if (query.isError)
    return (
      <Feedback
        error
        title="Não foi possível ler seu cenário"
        description="Tente novamente para consultar suas oportunidades."
        retry={() => void query.refetch()}
      />
    );
  const open = query.data.filter((o) => o.status === "Aberta");
  const compatible = open.filter((o) => o.compatibility);
  const deadlines = open
    .filter((o) => saved.includes(o.id))
    .sort((a, b) => a.opening.localeCompare(b.opening))
    .slice(0, 3);
  return (
    <>
      <PageHeader
        title="Seu próximo movimento."
        description={
          env.USE_MOCK_AUTH
            ? `Seu espaço de oportunidades · ${name}`
            : "Acompanhe oportunidades compatíveis e o perfil da sua empresa no Atlas."
        }
        actions={
          <Link
            className="btn-outline !min-h-10 !py-2"
            href="/empresa/oportunidades"
          >
            Explorar oportunidades
            <ArrowUpRight size={15} />
          </Link>
        }
      />
      <section className="company-brief">
        <div className="brief-crosshair" aria-hidden="true" />
        <div>
          <p className="eyebrow !text-blue-300">
            <ScanLine size={14} />
            LEITURA DO SEU CENÁRIO
          </p>
          <h2>
            Existe espaço para
            <br />o seu negócio <em>ir além.</em>
          </h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-slate-300">
            Seu perfil é o ponto de partida. Explore as oportunidades com
            correspondência informada e escolha onde concentrar sua atenção.
          </p>
          <Link
            className="mt-7 inline-flex items-center gap-4 text-xs text-white"
            href="/empresa/oportunidades"
          >
            Descobrir meu próximo caminho
            <ArrowRight size={16} />
          </Link>
        </div>
        <div className="brief-numbers">
          <div>
            <strong>{String(compatible.length).padStart(2, "0")}</strong>
            <span>oportunidades compatíveis</span>
          </div>
          <div>
            <strong>{String(saved.length).padStart(2, "0")}</strong>
            <span>processos no seu horizonte</span>
          </div>
          <small>
            Leitura da base disponível · {open.length} processos abertos
          </small>
        </div>
      </section>
      <div className="mt-9 grid gap-8 xl:grid-cols-[1fr_290px]">
        <section>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="editorial-label">01 / DESCOBERTAS</p>
              <h2 className="mt-2 text-lg font-semibold">
                Um encontro com o seu perfil
              </h2>
            </div>
            <Link
              className="text-xs text-blue-600"
              href="/empresa/oportunidades"
            >
              Ver todas ↗
            </Link>
          </div>
          <div className="panel">
            {compatible.slice(0, 3).map((o) => (
              <OpportunityRow key={o.id} opportunity={o} compact />
            ))}
          </div>
        </section>
        <aside>
          <p className="editorial-label">02 / NO RADAR</p>
          <h2 className="mt-2 mb-6 text-lg font-semibold">
            Próximas aberturas
          </h2>
          {deadlines.length ? (
            <ol className="deadline-list">
              {deadlines.map((o) => (
                <li key={o.id}>
                  <span>{dateLabel(o.opening).slice(0, 5)}</span>
                  <Link href={`/empresa/oportunidades/${o.id}`}>
                    {o.title}
                    <small>
                      {o.city} / {o.state}
                    </small>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="border-t py-6 text-xs leading-6 text-slate-500">
              Acompanhe oportunidades para organizar as próximas datas aqui.
            </p>
          )}
          <div className="mt-8 border-t pt-6">
            <CheckCircle2 size={20} className="mb-3 text-blue-500" />
            <h3 className="text-sm font-medium">
              Um perfil bem preenchido abre caminhos.
            </h3>
            <p className="mt-2 text-xs leading-6 text-slate-500">
              Mantenha suas atividades e documentos atualizados para uma análise
              mais precisa.
            </p>
            <Link className="text-link mt-4" href="/empresa/perfil">
              Revisar perfil
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
export function EmpresaDashboard() {
  if (!env.USE_MOCK_AUTH)
    return (
      <UnavailableFeature
        title="Seu próximo movimento."
        description="Oportunidades e acompanhamento serão ativados quando estiverem disponíveis. As análises públicas já podem ser consultadas."
      />
    );
  return <DemoEmpresaDashboard />;
}
