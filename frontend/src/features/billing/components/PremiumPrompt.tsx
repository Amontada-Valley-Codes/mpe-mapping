"use client";
import Link from "next/link";
import { Dialog } from "@base-ui/react/dialog";
import { Check, LockKeyhole, X } from "lucide-react";
import { PLANS, currency } from "@/shared/config/product";

const gestorPlan = PLANS.find((plan) => plan.role === "gestor")!;

/** Aviso exibido quando alguém tenta usar um recurso do plano Gestor Público. */
export function PremiumPrompt({
  open,
  onOpenChange,
  feature = "Exportação",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feature?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[#001e2d]/60" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[520px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 text-ink shadow-[0_30px_80px_-20px_rgb(0_30_45/0.6)] sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-full bg-amber-tint">
            <LockKeyhole className="text-[#a86a00]" size={22} aria-hidden />
          </span>
          <Dialog.Title className="mt-4 pr-8 text-2xl leading-tight font-semibold">
            {feature || "Este recurso"} faz parte do plano Gestor Público
          </Dialog.Title>
          <Dialog.Description className="mt-3 text-muted-foreground">
            Com a assinatura você libera este recurso e todas as análises do
            Atlas. Os indicadores deste painel continuam gratuitos.
          </Dialog.Description>
          <ul className="mt-5 grid gap-2 text-[15px]">
            {gestorPlan.benefits.map((benefit) => (
              <li key={benefit} className="flex gap-2.5">
                <Check
                  size={18}
                  className="mt-0.5 shrink-0 text-teal"
                  aria-hidden
                />
                {benefit}
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-xl bg-canvas px-4 py-3 text-[15px]">
            <span className="ds-display text-xl font-semibold tabular-nums">
              {currency(gestorPlan.monthlyPrice)}
            </span>{" "}
            por mês
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Link className="ds-btn ds-btn-primary" href="/cadastro?perfil=gestor">
              Assinar o plano Gestor
            </Link>
            <Link className="ds-btn ds-btn-outline" href="/login?perfil=gestor">
              Já tenho conta
            </Link>
            <Dialog.Close className="ds-btn text-muted-foreground hover:text-ink">
              Agora não
            </Dialog.Close>
          </div>
          <Dialog.Close
            aria-label="Fechar aviso"
            className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-canvas hover:text-ink"
          >
            <X size={20} aria-hidden />
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function PremiumNotice() {
  return (
    <div className="panel p-8">
      <span className="ds-tag ds-tag-amber">Plano Gestor Público</span>
      <h1 className="mt-3 text-2xl font-semibold">
        Sua conta ainda não tem uma assinatura ativa.
      </h1>
      <p className="my-4 max-w-xl text-muted-foreground">
        Análises detalhadas, gráficos adicionais e downloads exigem uma
        assinatura ativa. Os indicadores principais e a consulta por município e
        ano continuam gratuitos no painel aberto.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link className="btn-primary" href="/#planos">
          Ver plano
        </Link>
        <Link className="btn-secondary" href="/poder-publico">
          Continuar no painel aberto
        </Link>
      </div>
    </div>
  );
}
