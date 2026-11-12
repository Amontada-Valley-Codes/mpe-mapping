"use client";
import Link from "next/link";
import { ArrowRight, Check, Info } from "lucide-react";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import { env } from "@/shared/config/env";
import { Lead, Panel } from "@/features/analytics/components/gestor/ui";
import { useOpportunities, useSaved } from "@/features/oportunidades/hooks";
import { OpportunityCard } from "@/features/oportunidades/components/OpportunityCard";
import { deadline, place } from "@/features/oportunidades/format";
import { useDemoStore } from "../store";

/** Nome curto para a saudação: "Horizonte Soluções Ltda." → "Horizonte Soluções". */
const shortName = (name: string) =>
  name.replace(/\s+(ltda\.?|eireli|me|epp|s\.?a\.?|mei)$/i, "").trim();

function StatusCard({
  ok,
  title,
  note,
  href,
  action,
}: {
  ok: boolean;
  title: string;
  note: string;
  href: string;
  /** Texto do próximo passo, quando há algo a fazer (ex.: "Pagar agora"). */
  action?: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-[88px] items-start gap-3 rounded-xl border border-line bg-white p-4 hover:border-input"
    >
      <span
        aria-hidden
        className={`grid size-9 shrink-0 place-items-center rounded-full ${ok ? "bg-success-tint text-success" : "bg-warning-tint text-warning"}`}
      >
        {ok ? <Check size={18} /> : <Info size={18} />}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-bold">{title}</span>
        <span className="block text-sm text-muted-foreground">{note}</span>
        {action && (
          <span className="mt-1.5 inline-flex items-center gap-1 text-sm font-bold text-ink">
            {action}
            <ArrowRight size={16} aria-hidden />
          </span>
        )}
      </span>
    </Link>
  );
}

function DemoEmpresaDashboard() {
  const query = useOpportunities();
  const { saved, toggle, pending } = useSaved();
  const profile = useDemoStore((s) => s.profile);
  const validation = useDemoStore((s) => s.validation);
  const paid = useDemoStore((s) => s.paid);
  const digest = useDemoStore((s) => s.digest);

  const all = query.data ?? [];
  const open = all.filter((o) => o.status === "Aberta" && !deadline(o).closed);
  const compatible = open
    .filter((o) => o.compatibility)
    .sort((a, b) => a.opening.localeCompare(b.opening));
  const high = compatible.filter((o) => o.compatibility === "Alta").length;
  const followedOpen = open
    .filter((o) => saved.includes(o.id))
    .sort((a, b) => a.opening.localeCompare(b.opening));
  const next = followedOpen[0] ?? compatible[0];
  const nextDays = next ? deadline(next).days : null;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
          Olá, {shortName(profile.name)}
        </h1>
        {query.isSuccess && (
          <Lead>
            <strong className="text-ink">
              {compatible.length} {compatible.length === 1 ? "oportunidade aberta" : "oportunidades abertas"}
            </strong>{" "}
            {compatible.length === 1 ? "combina" : "combinam"} com sua empresa.
            {followedOpen[0] && nextDays !== null && (
              <>
                {" "}O prazo de propostas de uma das que você acompanha termina{" "}
                <strong className="text-ink">
                  {nextDays === 0 ? "hoje" : nextDays === 1 ? "amanhã" : `em ${nextDays} dias`}
                </strong>
                .
              </>
            )}
          </Lead>
        )}
      </header>

      {query.isPending ? (
        <div role="status" aria-label="Carregando oportunidades" className="h-48 animate-pulse rounded-2xl bg-white" />
      ) : query.isError ? (
        <div role="alert" className="rounded-2xl border border-line bg-white p-6 text-[15px]">
          <p className="font-semibold">Não foi possível carregar as oportunidades.</p>
          <button type="button" className="ds-btn ds-btn-outline mt-4" onClick={() => void query.refetch()}>
            Tentar novamente
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="t-combinam" className="flex flex-col gap-4 rounded-2xl bg-ink p-6 text-white md:p-8">
            <h2 id="t-combinam" className="text-[17px] font-bold text-on-dark">
              Combinam com sua empresa
            </h2>
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-[48px] leading-none font-extrabold tabular-nums">{compatible.length}</span>
              <span className="text-[17px] text-[#e6edf3]">
                oportunidades abertas · {high} com compatibilidade alta
              </span>
            </p>
            <Link
              href="/empresa/oportunidades?compativeis=1"
              className="mt-auto inline-flex min-h-11 items-center gap-2 self-start rounded-lg bg-white px-5 text-[15px] font-bold text-ink hover:bg-[#e6edf3]"
            >
              Ver oportunidades
              <ArrowRight size={18} aria-hidden />
            </Link>
          </section>

          <section aria-labelledby="t-prazo" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-6 md:p-8">
            <h2 id="t-prazo" className="text-[17px] font-bold text-muted-foreground">
              {followedOpen[0] ? "Próximo prazo das que você acompanha" : "Próximo prazo de propostas"}
            </h2>
            {next ? (
              <>
                <p className={`text-[15px] ${deadline(next).urgent ? "font-bold text-warning" : "text-muted-foreground"}`}>
                  {deadline(next).text}
                </p>
                <p className="text-xl leading-snug font-bold">{next.title}</p>
                <p className="text-[15px] text-muted-foreground">
                  {next.number} · {next.agency} · {place(next)}
                </p>
                <Link
                  href={`/empresa/oportunidades/${encodeURIComponent(next.id)}`}
                  className="mt-auto inline-flex min-h-11 items-center gap-2 self-start text-[15px] font-semibold text-ink underline-offset-4 hover:underline"
                >
                  Ver detalhes
                  <ArrowRight size={18} aria-hidden />
                </Link>
              </>
            ) : (
              <p className="text-[15px] text-muted-foreground">
                Nenhuma oportunidade aberta no momento.
              </p>
            )}
          </section>
        </div>
      )}

      <section aria-labelledby="t-conta" className="flex flex-col gap-3">
        <h2 id="t-conta" className="text-xl font-bold">
          Sua conta
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <StatusCard
            ok={validation === "validado"}
            title={validation === "validado" ? "Cadastro validado" : "Cadastro em análise"}
            note={
              validation === "validado"
                ? "Documentos aprovados no cadastro"
                : "Avisaremos por e-mail quando terminar"
            }
            href="/empresa/perfil"
          />
          <StatusCard
            ok={paid}
            title={paid ? "Assinatura ativa" : "Assinatura pendente"}
            note={paid ? "Plano Atlas Essencial" : "Conclua o pagamento para manter o acesso"}
            href={paid ? "/empresa/assinatura" : "/checkout"}
            action={paid ? undefined : "Pagar agora"}
          />
          <StatusCard
            ok={digest}
            title={digest ? "Resumo por e-mail ligado" : "Resumo por e-mail desligado"}
            note={digest ? "Novas oportunidades compatíveis" : "Ligue em Perfil e preferências"}
            href="/empresa/perfil"
          />
        </div>
      </section>

      {query.isSuccess && (
        <Panel
          id="t-novas"
          title="Novas para você"
          description="Abertas e compatíveis com o perfil da empresa, pela data de abertura"
          action={
            <Link
              href="/empresa/oportunidades?compativeis=1"
              className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-ink underline-offset-4 hover:underline"
            >
              Ver todas
              <ArrowRight size={16} aria-hidden />
            </Link>
          }
        >
          {compatible.length ? (
            <div className="flex flex-col gap-3">
              {compatible.slice(0, 4).map((o) => (
                <OpportunityCard
                  key={o.id}
                  o={o}
                  saved={saved.includes(o.id)}
                  onToggle={() => toggle(o.id)}
                  pending={pending}
                  showReason={false}
                />
              ))}
            </div>
          ) : (
            <p className="text-[15px] text-muted-foreground">
              Nenhuma oportunidade compatível aberta agora. Confira se os CNAEs da
              empresa estão completos em Perfil e preferências.
            </p>
          )}
        </Panel>
      )}
    </div>
  );
}

export function EmpresaDashboard() {
  if (!env.USE_MOCK_AUTH)
    return (
      <UnavailableFeature
        title="Início"
        description="As oportunidades aparecem aqui quando o serviço de licitações estiver disponível."
      />
    );
  return <DemoEmpresaDashboard />;
}
