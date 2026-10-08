"use client";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  QrCode,
} from "lucide-react";
import { Brand } from "@/shared/components/Brand";
import { Button } from "@/shared/ui/button";
import { PLAN, currency } from "@/shared/config/product";
import { env } from "@/shared/config/env";
import { useDemoStore } from "@/features/empresa/store";
import { beginCheckout } from "../api";
function DemoCheckout() {
  const [method, setMethod] = useState<"pix" | "card">("pix");
  const [confirmed, setConfirmed] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const validation = useDemoStore((s) => s.validation);
  const setPaid = useDemoStore((s) => s.setPaid);
  const mutation = useMutation({
    mutationFn: beginCheckout,
    onSuccess: (r) => {
      if (r.status === "demo_confirmed" && env.USE_MOCK_AUTH) {
        setPaid(true);
        setConfirmed(true);
      } else if (r.url) window.location.assign(r.url);
    },
    onError: () =>
      setError(
        "Não foi possível iniciar o pagamento. Tente novamente. Nenhuma confirmação foi recebida.",
      ),
  });
  if (env.USE_MOCK_AUTH && validation !== "validado")
    return (
      <main className="mx-auto max-w-xl px-6 py-20">
        <Brand />
        <h1 className="mt-10 text-3xl font-medium">
          Vamos concluir a validação primeiro.
        </h1>
        <p className="my-6 text-sm leading-7 text-slate-500">
          Seu cadastro ainda possui uma pendência. Atualize os documentos antes
          de continuar para o pagamento.
        </p>
        <Link className="btn-primary" href="/empresa/documentos">
          Ver documentos
        </Link>
      </main>
    );
  return (
    <main className="min-h-screen bg-[#f7f9fc]">
      <header className="border-b bg-white">
        <div className="wrap flex h-23 items-center justify-between">
          <Brand />
          <Link className="text-xs text-slate-500" href="/empresa/assinatura">
            Voltar à minha conta
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-5 py-14">
        {confirmed ? (
          <section className="panel mx-auto max-w-xl p-10 text-center">
            <CheckCircle2 className="mx-auto text-emerald-600" size={44} />
            <p className="eyebrow mt-7 justify-center">
              PRÓXIMA PARADA: OPORTUNIDADES
            </p>
            <h1 className="text-3xl font-medium">Tudo pronto para explorar.</h1>
            <p className="mt-5 text-sm leading-7 text-slate-500">
              Pagamento confirmado na demonstração. Nenhum valor foi cobrado.
              Sua conta de exemplo está pronta para explorar o Atlas.
            </p>
            <Link className="btn-primary mt-8" href="/empresa/dashboard">
              Entrar no Atlas
              <ArrowRight size={16} />
            </Link>
          </section>
        ) : (
          <>
            <p className="eyebrow">UM NOVO HORIZONTE PARA SUA EMPRESA</p>
            <h1 className="text-4xl font-medium tracking-tight">
              Seu próximo passo.
            </h1>
            <p className="mt-4 mb-10 text-sm text-slate-500">
              Confira o plano e escolha como deseja continuar.
            </p>
            <div className="grid gap-8 md:grid-cols-[1fr_340px]">
              <section className="panel p-7">
                <h2 className="text-xl font-medium">Forma de pagamento</h2>
                <div className="my-7 grid grid-cols-2 gap-3">
                  {(["pix", "card"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setMethod(m)}
                      aria-pressed={method === m}
                      className={`flex items-center gap-3 rounded border p-5 text-sm ${method === m ? "border-blue-500 bg-blue-50 text-blue-700" : "bg-white text-slate-500"}`}
                    >
                      {m === "pix" ? (
                        <QrCode size={20} />
                      ) : (
                        <CreditCard size={20} />
                      )}{" "}
                      {m === "pix" ? "Pix" : "Cartão"}
                    </button>
                  ))}
                </div>
                <div className="border-l-2 border-blue-400 bg-blue-50 p-4 text-xs leading-6 text-blue-800">
                  {env.USE_MOCK_AUTH
                    ? "Modo demonstrativo: o botão abaixo simula a confirmação. Não informe dados bancários. Nenhuma cobrança será realizada."
                    : "Você será encaminhado para o ambiente seguro do provedor para concluir o pagamento. A liberação depende da confirmação do backend."}
                </div>
                <label className="mt-7 flex items-start gap-3 text-xs leading-6 text-slate-600">
                  <input
                    className="mt-1.5 accent-blue-600"
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                  />
                  {env.USE_MOCK_AUTH
                    ? "Entendo que este pagamento é uma simulação sem cobrança."
                    : `Confirmo a escolha do plano mensal ${PLAN.name} e desejo consultar as condições de contratação no provedor.`}
                </label>
                {error && (
                  <p role="alert" className="field-error mt-4">
                    {error}
                  </p>
                )}
                <Button
                  className="mt-7 h-12 w-full justify-between px-5"
                  disabled={!accepted || mutation.isPending}
                  onClick={() => {
                    setError("");
                    mutation.mutate(method);
                  }}
                >
                  {mutation.isPending
                    ? "Processando..."
                    : env.USE_MOCK_AUTH
                      ? "Simular pagamento confirmado"
                      : "Continuar para pagamento"}
                  <ArrowRight size={16} />
                </Button>
                <p className="mt-5 flex items-center justify-center gap-2 text-[10px] text-slate-400">
                  <ShieldCheck size={14} />
                  Seus dados de pagamento não são armazenados pelo frontend.
                </p>
              </section>
              <aside className="border-t-2 border-blue-500 bg-white p-7">
                <p className="editorial-label">RESUMO DA ASSINATURA</p>
                <h2 className="mt-5 text-xl font-medium">{PLAN.name}</h2>
                <p className="my-6 text-4xl font-semibold">
                  {currency(PLAN.monthlyPrice)}
                  <span className="text-sm font-normal text-slate-400">
                    {" "}
                    / mês
                  </span>
                </p>
                <ul className="space-y-4 border-t pt-6">
                  {PLAN.benefits.map((b) => (
                    <li
                      className="flex gap-2 text-xs leading-6 text-slate-500"
                      key={b}
                    >
                      <Check
                        size={15}
                        className="mt-1 shrink-0 text-blue-500"
                      />
                      {b}
                    </li>
                  ))}
                </ul>
                <p className="mt-6 text-[10px] leading-5 text-slate-400">
                  Preço de referência configurado para o plano. O valor final é
                  confirmado pelo serviço de pagamento.
                </p>
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
export function Checkout() {
  if (!env.USE_MOCK_AUTH)
    return (
      <main className="wrap min-h-screen py-8">
        <Brand />
        <UnavailableFeature
          title="Seu acesso a novas possibilidades."
          description="A contratação de planos ainda não está disponível. Nenhuma cobrança será realizada."
        />
      </main>
    );
  return <DemoCheckout />;
}
