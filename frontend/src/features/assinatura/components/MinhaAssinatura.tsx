"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check } from "lucide-react";
import {
  AccountCard as Card,
  AccountHeader as Header,
} from "@/features/billing/components/GestorAccount";
import { PLANS, currency } from "@/shared/config/product";
import { cancelSubscription, mySubscription } from "../api";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC" });

const BENEFICIOS = [
  "Todos os municípios",
  ...PLANS.find((p) => p.role === "gestor")!.benefits,
  "Relatórios em PDF e CSV",
];

/** Assinatura do Gestor Público: situação, próxima cobrança e cancelamento. */
export function MinhaAssinatura() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["minha-assinatura"], queryFn: mySubscription });
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  if (query.isPending)
    return (
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
        <Header title="Assinatura" description="Carregando…" />
        <div role="status" aria-label="Carregando a assinatura" className="h-56 animate-pulse rounded-2xl bg-white" />
      </div>
    );

  const a = query.data;
  if (query.isError || !a || a.status === "PENDENTE" || a.status === "PAUSADA")
    return (
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
        <Header
          title="Assinatura"
          description={
            query.isError
              ? "Não foi possível carregar a assinatura agora."
              : "Esta conta tem o Gestor Público sem uma assinatura feita pelo site."
          }
        />
        {query.isError ? (
          <button type="button" className="ds-btn ds-btn-outline self-start" onClick={() => void query.refetch()}>
            Tentar novamente
          </button>
        ) : (
          <p className="text-[15px] text-muted-foreground">
            O acesso foi liberado pela equipe Atlas. Para mudar algo, use{" "}
            <Link href="/gestor/ajuda" className="font-semibold underline">
              Fale com o suporte
            </Link>
            .
          </p>
        )}
      </div>
    );

  const cancelada = a.status === "CANCELADA";

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
      <Header
        title="Assinatura"
        description={
          cancelada
            ? `Sua assinatura foi cancelada. Você mantém o acesso até ${fmt(a.acessoAte!)}; depois a conta volta a ser grátis.`
            : `Sua assinatura está ativa.${a.proximaCobranca ? ` A próxima cobrança é em ${fmt(a.proximaCobranca)}.` : ""}`
        }
      />

      <section
        aria-labelledby="t-plano"
        className="grid gap-6 rounded-2xl border border-line bg-white p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-7"
      >
        <div className="flex flex-col gap-4">
          <span
            className={`self-start rounded-full px-3 py-1 text-sm font-bold ${cancelada ? "bg-[#fff4e5] text-[#7a4b00]" : "bg-[#e7f6ee] text-[#106b3a]"}`}
          >
            {cancelada ? "Cancelada" : "Ativa"}
          </span>
          <div>
            <h2 id="t-plano" className="text-xl font-bold">Gestor Público</h2>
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
                {cancelada ? fmt(a.acessoAte!) : a.proximaCobranca ? fmt(a.proximaCobranca) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Assinante desde</dt>
              <dd className="font-bold">{a.ativadaEm ? fmt(a.ativadaEm) : "—"}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-col gap-3 rounded-xl bg-surface p-5">
          <h3 className="text-[17px] font-bold">Incluído no seu plano</h3>
          <ul className="flex flex-col gap-2.5">
            {BENEFICIOS.map((b) => (
              <li key={b} className="flex gap-2.5 text-[15px]">
                <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-[#0c9aa3]" />
                {b}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {!cancelada && (
        <Card
          id="t-cancelar"
          title="Cancelar assinatura"
          description={`O Mercado Pago para de cobrar. Você mantém o acesso até ${a.proximaCobranca ? fmt(a.proximaCobranca) : "o fim do período pago"} e depois a conta volta a ser grátis, com o seu município.`}
        >
          {erro && (
            <p role="alert" className="rounded-xl bg-[#fdecec] p-3 text-[15px] font-semibold text-[#9b1c1c]">
              {erro}
            </p>
          )}
          {confirmando ? (
            <div role="alertdialog" aria-labelledby="t-confirma" className="flex flex-col gap-4 rounded-xl border border-[#f2c4bf] bg-danger-tint p-5">
              <p id="t-confirma" className="text-[15px]">
                Tem certeza? Depois de{" "}
                {a.proximaCobranca ? fmt(a.proximaCobranca) : "o fim do período pago"} você
                perde os outros municípios e as análises completas.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={enviando}
                  className="ds-btn border-danger bg-danger text-white hover:bg-[#912018]"
                  onClick={async () => {
                    setEnviando(true);
                    setErro(undefined);
                    const r = await cancelSubscription();
                    setEnviando(false);
                    setConfirmando(false);
                    if (!r.ok) {
                      setErro(r.message);
                      return;
                    }
                    toast.success(`Assinatura cancelada. Acesso até ${fmt(r.acessoAte)}.`);
                    void client.invalidateQueries({ queryKey: ["minha-assinatura"] });
                  }}
                >
                  {enviando ? "Cancelando…" : "Sim, cancelar"}
                </button>
                <button type="button" className="ds-btn ds-btn-outline" onClick={() => setConfirmando(false)}>
                  Manter assinatura
                </button>
              </div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                className="ds-btn ds-btn-outline border-danger text-danger"
                onClick={() => setConfirmando(true)}
              >
                Cancelar assinatura
              </button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
