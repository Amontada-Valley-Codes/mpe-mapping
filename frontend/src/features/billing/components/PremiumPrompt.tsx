"use client";
import Link from "next/link";
import { Dialog } from "@base-ui/react/dialog";
import { LockKeyhole, X } from "lucide-react";
import { Button } from "@/shared/ui/button";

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
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-slate-950/40" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 border border-slate-200 bg-white p-7 shadow-xl sm:p-9">
          <LockKeyhole className="mb-5 text-blue-600" size={25} />
          <Dialog.Title className="pr-5 text-2xl font-medium leading-tight tracking-tight">
            {feature === "Exportação" ? "Exportação disponível" : feature} no
            plano Gestor Público
          </Dialog.Title>
          <Dialog.Description className="mt-4 text-sm leading-7 text-slate-500">
            Exporte os dados e tenha acesso às análises completas do Atlas
            assinando o plano para Gestores Públicos.
          </Dialog.Description>
          <p className="mt-5 text-sm text-slate-600">
            A consulta aos indicadores principais continua gratuita.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link className="btn-primary" href="/#planos">
              Ver plano
            </Link>
            <Dialog.Close render={<Button variant="ghost" />}>
              Continuar consultando
            </Dialog.Close>
          </div>
          <Dialog.Close
            render={
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-3 top-3"
              />
            }
            aria-label="Fechar aviso"
          >
            <X size={18} />
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function PremiumNotice() {
  return (
    <div className="panel p-8">
      <p className="eyebrow">PLANO GESTOR PÚBLICO</p>
      <h1 className="text-2xl font-medium">Amplie sua análise.</h1>
      <p className="my-5 max-w-xl text-sm leading-7 text-slate-500">
        Análises detalhadas, gráficos adicionais e exportação exigem uma
        assinatura ativa. Os indicadores principais e a consulta por município e
        período continuam gratuitos.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link className="btn-primary" href="/#planos">
          Ver plano
        </Link>
        <Link className="btn-secondary" href="/poder-publico">
          Continuar no acesso gratuito
        </Link>
      </div>
    </div>
  );
}
