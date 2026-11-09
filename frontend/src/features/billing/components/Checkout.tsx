"use client";
import { usePrices } from "@/features/planos/hooks";
import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Brand } from "@/shared/components/Brand";
import { PLAN, currency } from "@/shared/config/product";
import { env } from "@/shared/config/env";
import { useDemoStore } from "@/features/empresa/store";
import {
  Done,
  PaymentChoice,
  StepActions,
  StepCard,
  type PayMethod,
} from "@/features/registration/components/ui";
import { beginCheckout } from "../api";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f3f6f9]">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1120px] items-center gap-3 px-4 py-3.5 sm:px-8">
          <Brand className="h-[30px]" />
        </div>
      </header>
      <main className="mx-auto flex max-w-[760px] flex-col gap-6 px-4 pt-9 pb-16 sm:px-8">
        {children}
      </main>
    </div>
  );
}

function DemoCheckout() {
  const prices = usePrices();
  const [method, setMethod] = useState<PayMethod>("pix");
  const [accepted, setAccepted] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string>();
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
        "Não foi possível iniciar o pagamento. Tente novamente. Nada foi cobrado.",
      ),
  });

  // Sem cadastro validado não há pagamento. Pendência se resolve reenviando o documento.
  if (env.USE_MOCK_AUTH && validation !== "validado")
    return (
      <Shell>
        <StepCard
          title={
            validation === "pendencia"
              ? "Falta corrigir o documento"
              : "Seu cadastro está em revisão"
          }
          description={
            validation === "pendencia"
              ? "O documento enviado não corresponde ao CNPJ informado. Envie o cartão CNPJ ou o contrato social para liberar o pagamento."
              : "Não conseguimos ler o documento automaticamente. Nossa equipe vai conferir e avisar você por e-mail; depois disso, o pagamento é liberado."
          }
        >
          <div className="flex flex-wrap justify-between gap-3 border-t border-line-soft pt-4">
            <Link
              href="/empresa/assinatura"
              className="inline-flex min-h-12 items-center rounded-xl border-[1.5px] border-line-mid bg-white px-5 text-base font-bold text-ink hover:border-ink"
            >
              Voltar à minha conta
            </Link>
            {validation === "pendencia" && (
              <Link
                href="/cadastro?perfil=empresa"
                className="inline-flex min-h-12 items-center rounded-xl bg-ink px-6 text-base font-bold text-white hover:bg-primary-hover"
              >
                Enviar outro documento
              </Link>
            )}
          </div>
        </StepCard>
      </Shell>
    );

  return (
    <Shell>
      <StepCard
        title={confirmed ? "Tudo pronto" : "Plano e pagamento"}
        description={
          confirmed
            ? env.USE_MOCK_AUTH
              ? "Pagamento confirmado no ambiente de teste. Nada foi cobrado."
              : "Pagamento confirmado. Sua área já está liberada."
            : `Plano ${PLAN.name}, ${currency(prices.empresa)} por mês. Escolha como prefere pagar.`
        }
      >
        {confirmed ? (
          <Done>
            <Link
              href="/empresa/dashboard"
              className="inline-flex min-h-[52px] items-center rounded-xl bg-ink px-6 text-[17px] font-bold text-white hover:bg-primary-hover"
            >
              Ver minhas oportunidades
            </Link>
          </Done>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {PLAN.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-base">
                  <Check
                    size={20}
                    strokeWidth={2.6}
                    aria-hidden
                    className="mt-0.5 shrink-0 text-success"
                  />
                  {b}
                </li>
              ))}
            </ul>
            <PaymentChoice
              plan={PLAN.name}
              price={currency(prices.empresa)}
              method={method}
              onMethod={setMethod}
              accepted={accepted}
              onAccepted={setAccepted}
              error={error}
            />
            <StepActions
              nextType="button"
              backLabel="Agora não"
              onBack={() => window.history.back()}
              nextDisabled={!accepted || mutation.isPending}
              nextLabel={
                mutation.isPending
                  ? "Processando…"
                  : method === "pix"
                    ? `Gerar Pix de ${currency(prices.empresa)}`
                    : `Pagar ${currency(prices.empresa)}`
              }
              onNext={() => {
                setError(undefined);
                mutation.mutate(method);
              }}
            />
          </>
        )}
      </StepCard>
    </Shell>
  );
}

export function Checkout() {
  if (!env.USE_MOCK_AUTH)
    return (
      <Shell>
        <StepCard
          title="Pagamento ainda não disponível"
          description="A contratação do plano ainda não está ligada ao provedor de pagamento. Nada foi cobrado."
        >
          <Link
            href="/empresa/dashboard"
            className="self-start text-base font-bold underline underline-offset-4"
          >
            Voltar para o início
          </Link>
        </StepCard>
      </Shell>
    );
  return <DemoCheckout />;
}
