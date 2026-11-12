"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  Loader2,
  LockKeyhole,
  TriangleAlert,
} from "lucide-react";
import { currency } from "@/shared/config/product";
import {
  mySubscription,
  renewSession,
  simulatePayment,
  startSubscription,
  type StatusAssinatura,
} from "../api";
import { MESES_PAGOS_NO_ANUAL, valorDoCiclo, type Periodicidade } from "../periodo";

const OPCOES: { k: Periodicidade; label: string }[] = [
  { k: "MENSAL", label: "Mensal" },
  { k: "ANUAL", label: "Anual" },
];

/** Plano, preço, ciclo e o botão que leva ao pagamento no Stripe. */
export function AssinarPlano({
  rotulo,
  titulo,
  descricao,
  preco,
  beneficios,
}: {
  rotulo: string;
  titulo: string;
  descricao: string;
  preco: number;
  beneficios: readonly string[];
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const [ciclo, setCiclo] = useState<Periodicidade>("MENSAL");
  const anual = ciclo === "ANUAL";
  const valor = valorDoCiclo(preco, ciclo);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <p className="text-sm font-bold tracking-[0.14em] text-ink-3">{rotulo}</p>
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] sm:text-[32px]">
          {titulo}
        </h1>
        <p className="text-[17px] text-ink-2">{descricao}</p>
      </header>

      <section aria-labelledby="t-plano" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-7">
        <h2 id="t-plano" className="sr-only">O que o plano libera</h2>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[15px] font-semibold">Como prefere pagar</legend>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-surface p-1.5">
            {OPCOES.map((o) => (
              <label
                key={o.k}
                className={`relative flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-[15px] font-bold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${ciclo === o.k ? "bg-ink text-white" : "text-ink hover:bg-white"}`}
              >
                <input
                  type="radio"
                  name="ciclo"
                  value={o.k}
                  checked={ciclo === o.k}
                  onChange={() => setCiclo(o.k)}
                  className="sr-only"
                />
                {o.label}
                {o.k === "ANUAL" && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${ciclo === o.k ? "bg-white/20 text-white" : "bg-success-tint text-success"}`}
                  >
                    2 meses grátis
                  </span>
                )}
              </label>
            ))}
          </div>
        </fieldset>
        <div aria-live="polite">
          <p>
            <strong className="text-4xl font-extrabold tabular-nums">{currency(valor)}</strong>
            <span className="text-muted-foreground">{anual ? " por ano" : " por mês"}</span>
          </p>
          <p className="mt-1 text-[15px] text-ink-2">
            {anual ? (
              <>
                Equivale a <strong className="tabular-nums">{currency(valor / 12)}</strong> por
                mês. Você paga {MESES_PAGOS_NO_ANUAL} mensalidades e leva 12.
              </>
            ) : (
              `No anual sai por ${currency(valorDoCiclo(preco, "ANUAL"))}: 2 meses grátis.`
            )}
          </p>
        </div>
        <ul className="flex flex-col gap-2 text-[15px]">
          {beneficios.map((b) => (
            <li key={b} className="flex items-start gap-2.5">
              <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-success" />
              {b}
            </li>
          ))}
        </ul>
        {error && (
          <p role="alert" className="rounded-xl bg-[#fdecec] p-3 text-[15px] font-semibold text-[#9b1c1c]">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={sending}
          className="ds-btn ds-btn-primary min-h-12"
          onClick={async () => {
            setSending(true);
            setError(undefined);
            const r = await startSubscription(ciclo);
            if (r.ok) window.location.assign(r.url);
            else {
              setError(r.message);
              setSending(false);
            }
          }}
        >
          <LockKeyhole size={17} aria-hidden />
          {sending ? "Abrindo o pagamento…" : "Ir para o pagamento"}
        </button>
        <p className="text-center text-sm text-ink-3">
          Pagamento seguro com cartão pelo Stripe.{" "}
          {anual ? "Renova a cada 12 meses." : "Renova todo mês."} Cancele quando
          quiser: o acesso segue até o fim do período pago.
        </p>
      </section>
    </div>
  );
}

const ESPERA_MS = 3_000;
const TENTATIVAS = 40;

type Etapa = "feita" | "agora" | "falta";

const cartao =
  "rounded-2xl border border-line bg-white p-6 shadow-[0_24px_60px_-32px_rgb(0_30_45/0.35)] sm:p-8";

function IconeEtapa({ etapa }: { etapa: Etapa }) {
  if (etapa === "feita")
    return <CheckCircle2 size={22} aria-hidden className="shrink-0 text-success" />;
  if (etapa === "agora")
    return <Loader2 size={22} aria-hidden className="shrink-0 text-brand motion-safe:animate-spin" />;
  return <Circle size={22} aria-hidden className="shrink-0 text-line-mid" />;
}

const RESUMO_ETAPA: Record<Etapa, string> = {
  feita: "concluído",
  agora: "em andamento",
  falta: "pendente",
};

/**
 * Volta do pagamento: espera o webhook do Stripe confirmar (esta página não
 * libera nada), renova a sessão e leva ao painel do plano.
 */
export function RetornoPagamento({
  assinaturaId,
  simulado,
  plano: planoInicial,
}: {
  assinaturaId: string;
  simulado: boolean;
  /** Pelo perfil de quem voltou; a assinatura confirma depois. */
  plano: "GESTOR" | "EMPRESA";
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusAssinatura | "ESPERANDO" | "DEMOROU">(
    "ESPERANDO",
  );
  const [confirmando, setConfirmando] = useState(false);
  const [checar, setChecar] = useState(!simulado);
  const [plano, setPlano] = useState(planoInicial);
  // "Verificar de novo" recomeça a espera.
  const [rodada, setRodada] = useState(0);
  const tentativas = useRef(0);

  useEffect(() => {
    if (!checar) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    tentativas.current = 0;
    const olhar = async () => {
      const a = await mySubscription().catch(() => null);
      if (!alive) return;
      if (a) setPlano(a.plano);
      if (a?.status === "ATIVA") {
        setStatus("ATIVA");
        // A conta grátis virou Gestor: a sessão nova traz o perfil novo.
        await renewSession().catch(() => undefined);
        router.replace(a.plano === "EMPRESA" ? "/empresa/dashboard" : "/gestor/dashboard");
        router.refresh();
        return;
      }
      if (a?.status === "PAUSADA" || a?.status === "CANCELADA") {
        setStatus(a.status);
        return;
      }
      tentativas.current += 1;
      if (tentativas.current >= TENTATIVAS) {
        setStatus("DEMOROU");
        return;
      }
      timer = setTimeout(() => void olhar(), ESPERA_MS);
    };
    void olhar();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [checar, router, rodada]);

  const empresa = plano === "EMPRESA";

  if (simulado && !checar)
    return (
      <section aria-labelledby="t-retorno" className={`${cartao} flex flex-col items-start gap-3`}>
        <span className="rounded-full bg-warning-tint px-3 py-1 text-sm font-bold text-warning">
          Ambiente de teste
        </span>
        <h1 id="t-retorno" className="text-[26px] leading-tight font-extrabold tracking-[-0.02em]">
          Pagamento simulado
        </h1>
        <p className="text-base text-ink-2">
          O Stripe não está configurado neste ambiente. Confirme para fazer de
          conta que o pagamento foi aprovado.
        </p>
        <button
          type="button"
          disabled={confirmando}
          className="ds-btn ds-btn-primary mt-2"
          onClick={async () => {
            setConfirmando(true);
            await simulatePayment(assinaturaId);
            setChecar(true);
          }}
        >
          {confirmando ? "Confirmando…" : "Confirmar pagamento de teste"}
        </button>
      </section>
    );

  if (status === "PAUSADA" || status === "CANCELADA")
    return (
      <section role="alert" aria-labelledby="t-retorno" className={`${cartao} flex flex-col items-start gap-4`}>
        <span className="grid size-12 place-items-center rounded-full bg-danger-tint text-danger">
          <TriangleAlert size={26} aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 id="t-retorno" className="text-[26px] leading-tight font-extrabold tracking-[-0.02em]">
            O pagamento não foi concluído
          </h1>
          <p className="text-base text-ink-2">
            A sua conta continua como estava. Você pode tentar de novo quando
            quiser, com o mesmo cartão ou outro.
          </p>
        </div>
        <a href={empresa ? "/checkout" : "/assinar"} className="ds-btn ds-btn-primary">
          Tentar de novo
        </a>
      </section>
    );

  const ativa = status === "ATIVA";
  const demorou = status === "DEMOROU";
  const etapas: [string, Etapa][] = [
    ["Pagamento enviado ao Stripe", "feita"],
    ["Confirmação do pagamento", ativa ? "feita" : demorou ? "falta" : "agora"],
    [empresa ? "Plano Empresa liberado" : "Gestor Público liberado", ativa ? "feita" : "falta"],
  ];

  return (
    <section aria-labelledby="t-retorno" className={cartao}>
      <div role="status" aria-live="polite" className="flex items-start gap-4">
        <span
          className={`grid size-12 shrink-0 place-items-center rounded-full ${
            ativa
              ? "bg-success-tint text-success"
              : demorou
                ? "bg-warning-tint text-warning"
                : "bg-tint text-brand"
          }`}
        >
          {ativa ? (
            <CheckCircle2 size={26} aria-hidden />
          ) : demorou ? (
            <Clock3 size={26} aria-hidden />
          ) : (
            <Loader2 size={26} aria-hidden className="motion-safe:animate-spin" />
          )}
        </span>
        <div className="flex flex-col gap-1">
          <h1 id="t-retorno" className="text-[26px] leading-tight font-extrabold tracking-[-0.02em]">
            {ativa
              ? "Pagamento confirmado"
              : demorou
                ? "Ainda esperando o Stripe"
                : "Confirmando o seu pagamento"}
          </h1>
          <p className="text-base text-ink-2">
            {ativa
              ? "Tudo certo. Abrindo o seu painel…"
              : demorou
                ? "A confirmação está demorando mais que o normal. Assim que chegar, o acesso é liberado sozinho; você pode fechar esta página."
                : "Costuma levar poucos segundos. Não precisa recarregar a página."}
          </p>
        </div>
      </div>

      <ol aria-label="Etapas da assinatura" className="mt-6 flex flex-col gap-3.5 border-t border-line-soft pt-5">
        {etapas.map(([texto, etapa]) => (
          <li
            key={texto}
            className={`flex items-center gap-3 text-[15px] ${etapa === "falta" ? "text-ink-3" : "font-semibold text-ink"}`}
          >
            <IconeEtapa etapa={etapa} />
            {texto}
            <span className="sr-only"> ({RESUMO_ETAPA[etapa]})</span>
          </li>
        ))}
      </ol>

      {(ativa || demorou) && (
        <div className="mt-6 flex flex-wrap gap-3">
          {ativa ? (
            <a href={empresa ? "/empresa/dashboard" : "/gestor/dashboard"} className="ds-btn ds-btn-primary">
              Ir para o painel
            </a>
          ) : (
            <>
              <button
                type="button"
                className="ds-btn ds-btn-primary"
                onClick={() => {
                  setStatus("ESPERANDO");
                  setRodada((r) => r + 1);
                }}
              >
                Verificar de novo
              </button>
              <a href={empresa ? "/empresa/dashboard" : "/poder-publico"} className="ds-btn ds-btn-outline">
                Voltar ao painel
              </a>
            </>
          )}
        </div>
      )}

      <p className="mt-6 flex items-center gap-2 border-t border-line-soft pt-4 text-sm text-ink-3">
        <LockKeyhole size={14} aria-hidden className="shrink-0" />
        Pagamento processado pelo Stripe. O Atlas não vê os dados do seu cartão.
      </p>
    </section>
  );
}
