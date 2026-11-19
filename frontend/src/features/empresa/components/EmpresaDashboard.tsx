"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Info } from "lucide-react";
import { env } from "@/shared/config/env";
import { mySubscription } from "@/features/assinatura/api";
import { PainelLicitacoes } from "@/features/oportunidades/components/PainelLicitacoes";
import { getAlerts } from "../api/conta";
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

/** Situação da conta no Início; null = ainda carregando. */
type Conta = {
  nome: string | null;
  cadastroOk: boolean;
  assinaturaOk: boolean | null;
  resumoOk: boolean | null;
};

function useContaDeExemplo(): Conta {
  const profile = useDemoStore((s) => s.profile);
  const validation = useDemoStore((s) => s.validation);
  const paid = useDemoStore((s) => s.paid);
  const digest = useDemoStore((s) => s.digest);
  return {
    nome: profile.name,
    cadastroOk: validation === "validado",
    assinaturaOk: paid,
    resumoOk: digest,
  };
}

function useContaDaApi(): Conta {
  // Mesmas chaves das telas de assinatura e de preferências: o cache é compartilhado.
  const assinatura = useQuery({ queryKey: ["minha-assinatura"], queryFn: mySubscription });
  const alertas = useQuery({ queryKey: ["empresa-alerts"], queryFn: getAlerts });
  return {
    nome: null,
    // Quem chega ao Início já teve o cartão CNPJ aprovado.
    cadastroOk: true,
    assinaturaOk: assinatura.isSuccess ? assinatura.data?.status === "ATIVA" : null,
    resumoOk: alertas.isSuccess ? alertas.data.ativo : null,
  };
}

/** O modo é fixo no build, então o hook escolhido nunca muda entre renders. */
const useConta = env.USE_MOCK_AUTH ? useContaDeExemplo : useContaDaApi;

/** Início da empresa: o mesmo para dados reais e de exemplo. */
export function EmpresaDashboard() {
  const query = useOpportunities();
  const { saved, toggle, pending } = useSaved();
  const conta = useConta();

  const all = query.data ?? [];
  const open = all.filter((o) => o.status === "Aberta" && !deadline(o).closed);
  // Os dados reais do PNCP ainda não trazem compatibilidade: aí o destaque são as abertas.
  const temCompat = open.some((o) => o.compatibility);
  const compatible = (temCompat ? open.filter((o) => o.compatibility) : open)
    .sort((a, b) => a.opening.localeCompare(b.opening));
  const high = compatible.filter((o) => o.compatibility === "Alta").length;
  const linkLista = temCompat
    ? "/empresa/oportunidades?compativeis=1"
    : "/empresa/oportunidades";
  const followedOpen = open
    .filter((o) => saved.includes(o.id))
    .sort((a, b) => a.opening.localeCompare(b.opening));
  const next = followedOpen[0] ?? compatible[0];
  const nextDays = next ? deadline(next).days : null;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
          {conta.nome ? `Olá, ${shortName(conta.nome)}` : "Olá"}
        </h1>
        {query.isSuccess && (
          <Lead>
            <strong className="text-ink">
              {compatible.length} {compatible.length === 1 ? "oportunidade aberta" : "oportunidades abertas"}
            </strong>{" "}
            {temCompat
              ? `${compatible.length === 1 ? "combina" : "combinam"} com sua empresa.`
              : `${compatible.length === 1 ? "está" : "estão"} com propostas abertas.`}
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
              {temCompat ? "Combinam com sua empresa" : "Com propostas abertas"}
            </h2>
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-[48px] leading-none font-extrabold tabular-nums">{compatible.length}</span>
              <span className="text-[17px] text-[#e6edf3]">
                oportunidades abertas
                {temCompat && ` · ${high} com compatibilidade alta`}
              </span>
            </p>
            <Link
              href={linkLista}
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

      <PainelLicitacoes />

      <section aria-labelledby="t-conta" className="flex flex-col gap-3">
        <h2 id="t-conta" className="text-xl font-bold">
          Sua conta
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <StatusCard
            ok={conta.cadastroOk}
            title={conta.cadastroOk ? "Cadastro validado" : "Cadastro em análise"}
            note={
              conta.cadastroOk
                ? "Cartão CNPJ conferido no cadastro"
                : "Avisaremos por e-mail quando terminar"
            }
            href="/empresa/perfil"
          />
          <StatusCard
            ok={conta.assinaturaOk !== false}
            title={
              conta.assinaturaOk === null
                ? "Assinatura"
                : conta.assinaturaOk
                  ? "Assinatura ativa"
                  : "Assinatura pendente"
            }
            note={
              conta.assinaturaOk === false
                ? "Conclua o pagamento para manter o acesso"
                : "Plano Atlas Essencial"
            }
            href={conta.assinaturaOk === false ? "/checkout" : "/empresa/assinatura"}
            action={conta.assinaturaOk === false ? "Pagar agora" : undefined}
          />
          <StatusCard
            ok={conta.resumoOk !== false}
            title={
              conta.resumoOk === false
                ? "Resumo por e-mail desligado"
                : "Resumo por e-mail ligado"
            }
            note={
              conta.resumoOk === false
                ? "Ligue em Perfil e preferências"
                : "Novas oportunidades por e-mail"
            }
            href="/empresa/perfil"
          />
        </div>
      </section>

      {query.isSuccess && (
        <Panel
          id="t-novas"
          title="Novas para você"
          description={
            temCompat
              ? "Abertas e compatíveis com o perfil da empresa, pela data de abertura"
              : "Com propostas abertas, pela data de abertura"
          }
          action={
            <Link
              href={linkLista}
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

