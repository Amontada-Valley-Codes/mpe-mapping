"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Clock3, LockKeyhole, TriangleAlert } from "lucide-react";
import { currency } from "@/shared/config/product";
import {
  mySubscription,
  renewSession,
  simulatePayment,
  startSubscription,
  type StatusAssinatura,
} from "../api";

/** Plano, preço e o botão que leva ao pagamento. */
export function AssinarGestor({
  preco,
  beneficios,
  municipio,
}: {
  preco: number;
  beneficios: readonly string[];
  municipio?: string;
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <p className="text-sm font-bold tracking-[0.14em] text-[#3d5466]">PLANO GESTOR PÚBLICO</p>
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] sm:text-[32px]">
          Todos os municípios e as análises completas
        </h1>
        <p className="text-[17px] text-[#22394a]">
          Sua conta continua a mesma.
          {municipio ? ` ${municipio} segue como o seu município principal.` : ""}
        </p>
      </header>

      <section aria-labelledby="t-plano" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-7">
        <h2 id="t-plano" className="sr-only">O que o plano libera</h2>
        <p>
          <strong className="text-4xl font-extrabold tabular-nums">{currency(preco)}</strong>
          <span className="text-muted-foreground"> por mês</span>
        </p>
        <ul className="flex flex-col gap-2 text-[15px]">
          {beneficios.map((b) => (
            <li key={b} className="flex items-start gap-2.5">
              <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-[#17603f]" />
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
            const r = await startSubscription();
            if (r.ok) window.location.assign(r.url);
            else {
              setError(r.message);
              setSending(false);
            }
          }}
        >
          <LockKeyhole size={17} aria-hidden />
          {sending ? "Abrindo o pagamento…" : "Assinar com o Mercado Pago"}
        </button>
        <p className="text-sm text-muted-foreground">
          Cobrança mensal no Mercado Pago. Se cancelar, a conta volta a ser grátis
          e continua mostrando o seu município.
        </p>
      </section>
    </div>
  );
}

const ESPERA_MS = 3_000;
const TENTATIVAS = 40;

/**
 * Volta do pagamento: espera o Mercado Pago confirmar, renova a sessão (a
 * conta virou Gestor) e leva ao painel completo.
 */
export function RetornoPagamento({
  assinaturaId,
  simulado,
}: {
  assinaturaId: string;
  simulado: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusAssinatura | "ESPERANDO" | "DEMOROU">(
    "ESPERANDO",
  );
  const [confirmando, setConfirmando] = useState(false);
  const [checar, setChecar] = useState(!simulado);
  const tentativas = useRef(0);

  useEffect(() => {
    if (!checar) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const olhar = async () => {
      const a = await mySubscription().catch(() => null);
      if (!alive) return;
      if (a?.status === "ATIVA") {
        setStatus("ATIVA");
        await renewSession().catch(() => undefined);
        router.replace("/gestor/dashboard");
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
  }, [checar, router]);

  if (status === "ATIVA")
    return (
      <div role="status" className="flex flex-col items-start gap-3">
        <CheckCircle2 size={32} aria-hidden className="text-[#17603f]" />
        <h1 className="text-[28px] leading-tight font-extrabold">Pagamento confirmado</h1>
        <p className="text-[17px] text-[#22394a]">Abrindo o painel do Gestor Público…</p>
      </div>
    );
  if (status === "PAUSADA" || status === "CANCELADA")
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <TriangleAlert size={32} aria-hidden className="text-[#a86a00]" />
        <h1 className="text-[28px] leading-tight font-extrabold">O pagamento não foi concluído</h1>
        <p className="text-[17px] text-[#22394a]">
          Sua conta continua grátis. Você pode tentar de novo quando quiser.
        </p>
        <a href="/assinar" className="ds-btn ds-btn-primary">Tentar de novo</a>
      </div>
    );
  if (status === "DEMOROU")
    return (
      <div role="status" className="flex flex-col items-start gap-3">
        <Clock3 size={32} aria-hidden className="text-[#a86a00]" />
        <h1 className="text-[28px] leading-tight font-extrabold">Ainda esperando a confirmação</h1>
        <p className="text-[17px] text-[#22394a]">
          O Mercado Pago ainda não confirmou o pagamento. Assim que confirmar, sua
          conta vira Gestor Público sozinha. Pode fechar esta página.
        </p>
        <a href="/poder-publico" className="ds-btn ds-btn-outline">Voltar ao painel</a>
      </div>
    );

  if (simulado && !checar)
    return (
      <div className="flex flex-col items-start gap-3">
        <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-sm font-bold text-[#6b4e00]">
          Ambiente de teste
        </span>
        <h1 className="text-[28px] leading-tight font-extrabold">Pagamento simulado</h1>
        <p className="text-[17px] text-[#22394a]">
          O Mercado Pago não está configurado neste ambiente. Confirme para fazer
          de conta que o pagamento foi aprovado.
        </p>
        <button
          type="button"
          disabled={confirmando}
          className="ds-btn ds-btn-primary"
          onClick={async () => {
            setConfirmando(true);
            await simulatePayment(assinaturaId);
            setChecar(true);
          }}
        >
          {confirmando ? "Confirmando…" : "Confirmar pagamento de teste"}
        </button>
      </div>
    );

  return (
    <p role="status" className="flex items-center gap-2 text-[17px]">
      <Clock3 size={20} aria-hidden /> Esperando a confirmação do Mercado Pago…
    </p>
  );
}
