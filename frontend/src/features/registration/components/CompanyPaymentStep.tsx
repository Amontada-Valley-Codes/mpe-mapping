"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { beginCheckout } from "@/features/billing/api";
import { PLAN, currency } from "@/shared/config/product";
import { env } from "@/shared/config/env";
import { Button } from "@/shared/ui/button";
export function CompanyPaymentStep({
  onComplete,
  onBack,
}: {
  onComplete: () => void;
  onBack: () => void;
}) {
  const [method, setMethod] = useState<"pix" | "card">("pix");
  const [accepted, setAccepted] = useState(false);
  const payment = useMutation({
    mutationFn: () => beginCheckout(method),
    onSuccess: (r) => {
      if (r.status === "demo_confirmed" && env.USE_MOCK_AUTH) onComplete();
      else if (r.url) window.location.assign(r.url);
    },
  });
  return (
    <div className="space-y-6">
      <div className="border-y py-5">
        <p className="font-medium">{PLAN.name}</p>
        <p className="mt-2 text-3xl font-medium">
          {currency(PLAN.monthlyPrice)}
          <span className="text-sm font-normal text-slate-500"> / mês</span>
        </p>
        <p className="mt-2 text-sm text-slate-500">
          Assinatura mensal para sua Empresa.
        </p>
        <ul className="mt-4 space-y-2 text-sm text-slate-600">
          {PLAN.benefits.map((b) => (
            <li key={b}>✓ {b}</li>
          ))}
        </ul>
      </div>
      <fieldset disabled={payment.isPending}>
        <legend className="mb-3 text-sm font-medium">Forma de pagamento</legend>
        <div className="flex gap-6">
          {(["pix", "card"] as const).map((m) => (
            <label key={m} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="payment-method"
                value={m}
                checked={method === m}
                onChange={() => setMethod(m)}
              />
              {m === "pix" ? "Pix" : "Cartão"}
            </label>
          ))}
        </div>
      </fieldset>
      {env.USE_MOCK_AUTH && (
        <label className="flex items-start gap-3 text-xs leading-5 text-slate-500">
          <input
            className="mt-1"
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
          />
          Entendo que este pagamento é uma simulação sem cobrança.
        </label>
      )}
      {payment.isError && (
        <p role="alert" className="field-error">
          Não foi possível concluir o pagamento. Tente novamente.
        </p>
      )}
      {payment.data?.status === "pending" && !payment.data.url && (
        <p role="status" className="text-sm">
          Aguardando confirmação do pagamento.
        </p>
      )}
      <div className="flex justify-between gap-3 border-t pt-5">
        <Button
          type="button"
          variant="ghost"
          disabled={payment.isPending}
          onClick={onBack}
        >
          Voltar
        </Button>
        <Button
          type="button"
          disabled={payment.isPending || !env.USE_MOCK_AUTH || !accepted}
          onClick={() => payment.mutate()}
        >
          {payment.isPending ? "Processando..." : "Concluir pagamento"}
        </Button>
      </div>
    </div>
  );
}
