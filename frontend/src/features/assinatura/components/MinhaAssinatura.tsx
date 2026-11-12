"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, ExternalLink, LockKeyhole, TriangleAlert } from "lucide-react";
import { AccountHeader as Header } from "@/features/billing/components/GestorAccount";
import { PLAN, PLANS, currency } from "@/shared/config/product";
import { mySubscription, openPortal } from "../api";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC" });

const PLANO = {
  GESTOR: {
    nome: "Gestor Público",
    beneficios: [
      "Todos os municípios",
      ...PLANS.find((p) => p.role === "gestor")!.benefits,
      "Relatórios em PDF e CSV",
    ],
    ajuda: "/gestor/ajuda",
    assinar: "/assinar",
  },
  EMPRESA: {
    nome: PLAN.name,
    beneficios: PLAN.benefits,
    ajuda: "/empresa/ajuda",
    assinar: "/checkout",
  },
} as const;

/** Leva ao portal do Stripe: cartão, ciclo, faturas e cancelamento. */
function BotaoPortal({ rotulo = "Gerenciar assinatura" }: { rotulo?: string }) {
  const [abrindo, setAbrindo] = useState(false);
  const [erro, setErro] = useState<string>();
  return (
    <div className="flex flex-col items-start gap-3">
      {erro && (
        <p role="alert" className="rounded-xl bg-[#fdecec] p-3 text-[15px] font-semibold text-[#9b1c1c]">
          {erro}
        </p>
      )}
      <button
        type="button"
        disabled={abrindo}
        className="ds-btn ds-btn-primary"
        onClick={async () => {
          setAbrindo(true);
          setErro(undefined);
          const r = await openPortal();
          if (r.ok) window.location.assign(r.url);
          else {
            setErro(r.message);
            setAbrindo(false);
          }
        }}
      >
        {abrindo ? "Abrindo o portal…" : rotulo}
        <ExternalLink size={16} aria-hidden />
      </button>
    </div>
  );
}

/** Assinatura paga: situação, próxima cobrança e o portal do Stripe. */
export function MinhaAssinatura({
  plano = "GESTOR",
}: {
  plano?: keyof typeof PLANO;
}) {
  const query = useQuery({ queryKey: ["minha-assinatura"], queryFn: mySubscription });
  const info = PLANO[plano];

  if (query.isPending)
    return (
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
        <Header title="Assinatura" description="Plano, cobrança e faturas da sua conta." />
        <div
          role="status"
          aria-label="Carregando a assinatura"
          className="grid gap-6 rounded-2xl border border-line bg-white p-5 md:grid-cols-2 md:p-7"
        >
          <div className="flex flex-col gap-4 motion-safe:animate-pulse">
            <span className="h-7 w-20 rounded-full bg-surface" />
            <span className="h-6 w-40 rounded bg-surface" />
            <span className="h-10 w-48 rounded bg-surface" />
            <span className="mt-2 h-12 rounded-xl bg-surface" />
          </div>
          <div className="h-48 rounded-xl bg-surface motion-safe:animate-pulse" />
        </div>
      </div>
    );

  const a = query.data;
  if (query.isError)
    return (
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
        <Header title="Assinatura" description="Não foi possível carregar a assinatura agora." />
        <button type="button" className="ds-btn ds-btn-outline self-start" onClick={() => void query.refetch()}>
          Tentar novamente
        </button>
      </div>
    );

  // Sem assinatura feita pelo site.
  if (!a || a.status === "PENDENTE")
    return (
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
        {plano === "EMPRESA" ? (
          <>
            <Header
              title="Assinatura"
              description={`Assine o plano ${info.nome} para acompanhar licitações e receber alertas por e-mail.`}
            />
            <Link href={info.assinar} className="ds-btn ds-btn-primary self-start">
              Assinar o plano {info.nome}
            </Link>
          </>
        ) : (
          <>
            <Header
              title="Assinatura"
              description="Esta conta tem o Gestor Público sem uma assinatura feita pelo site."
            />
            <p className="text-[15px] text-muted-foreground">
              O acesso foi liberado pela equipe Atlas. Para mudar algo, use{" "}
              <Link href={info.ajuda} className="font-semibold underline">
                Fale com o suporte
              </Link>
              .
            </p>
          </>
        )}
      </div>
    );

  const cancelada = a.status === "CANCELADA";
  const pausada = a.status === "PAUSADA";
  const selo = cancelada
    ? { texto: "Cancelada", cor: "bg-[#fff4e5] text-[#7a4b00]" }
    : pausada
      ? { texto: "Pagamento pendente", cor: "bg-[#fdecec] text-[#9b1c1c]" }
      : { texto: "Ativa", cor: "bg-[#e7f6ee] text-[#106b3a]" };

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
      <Header
        title="Assinatura"
        description={
          cancelada
            ? `Sua assinatura foi cancelada. Você mantém o acesso até ${a.acessoAte ? fmt(a.acessoAte) : "o fim do período pago"}.`
            : pausada
              ? "A cobrança da renovação foi recusada e o acesso pago está suspenso até o pagamento."
              : "Plano, cobrança e faturas da sua conta."
        }
      />

      {(pausada || a.pagamentoPendente) && a.gerenciavel && (
        <div role="alert" className="flex gap-3 rounded-xl border border-[#f2c4bf] bg-danger-tint p-4 text-[15px]">
          <TriangleAlert size={20} aria-hidden className="mt-0.5 shrink-0 text-danger" />
          <p>
            A última cobrança no cartão não passou. Atualize o cartão no portal
            para {pausada ? "liberar o acesso de novo" : "não perder o acesso"}.
          </p>
        </div>
      )}

      <section
        aria-labelledby="t-plano"
        className="grid gap-6 rounded-2xl border border-line bg-white p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-7"
      >
        <div className="flex flex-col gap-4">
          <span className={`self-start rounded-full px-3 py-1 text-sm font-bold ${selo.cor}`}>
            {selo.texto}
          </span>
          <div>
            <h2 id="t-plano" className="text-xl font-bold">{info.nome}</h2>
            <p className="mt-1 text-[34px] leading-tight font-extrabold tracking-[-0.02em] tabular-nums">
              {currency(a.valorDoCiclo)}
              <span className="ml-2 text-base font-normal text-muted-foreground">
                {a.periodicidade === "ANUAL" ? "por ano" : "por mês"}
              </span>
            </p>
          </div>
          <dl className="grid gap-3 border-t border-line pt-4 text-[15px] sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">{cancelada ? "Acesso até" : "Próxima cobrança"}</dt>
              <dd className="font-bold">
                {cancelada
                  ? a.acessoAte ? fmt(a.acessoAte) : "—"
                  : a.proximaCobranca ? fmt(a.proximaCobranca) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Assinante desde</dt>
              <dd className="font-bold">{a.ativadaEm ? fmt(a.ativadaEm) : "—"}</dd>
            </div>
          </dl>
          {a.gerenciavel && (
            <div className="mt-auto flex flex-col gap-2 border-t border-line pt-4">
              <BotaoPortal
                rotulo={
                  pausada
                    ? "Atualizar o cartão"
                    : cancelada
                      ? "Reativar ou ver faturas"
                      : "Gerenciar assinatura"
                }
              />
              <p className="flex items-center gap-1.5 text-sm text-ink-3">
                <LockKeyhole size={13} aria-hidden className="shrink-0" />
                Cartão, ciclo, faturas e cancelamento no portal seguro do Stripe.
              </p>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3 rounded-xl bg-surface p-5">
          <h3 className="text-[17px] font-bold">Incluído no seu plano</h3>
          <ul className="flex flex-col gap-2.5">
            {info.beneficios.map((b) => (
              <li key={b} className="flex gap-2.5 text-[15px]">
                <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-[#0c9aa3]" />
                {b}
              </li>
            ))}
          </ul>
        </div>
      </section>

    </div>
  );
}
