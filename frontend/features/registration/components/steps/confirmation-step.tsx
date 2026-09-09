"use client";

import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  ShieldCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import type { RegistrationSnapshot } from "@/features/registration/types/registration";

type ConfirmationStepProps = {
  snapshot: RegistrationSnapshot;
  submitting: boolean;
  error?: string | null;
  onBack: () => Promise<unknown>;
  onConfirm: () => Promise<unknown>;
};

function formatCnpj(value: string): string {
  const numbers = value.replace(/\D/g, "").slice(0, 14);

  return numbers.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    "$1.$2.$3/$4-$5",
  );
}

export function ConfirmationStep({
  snapshot,
  submitting,
  error,
  onBack,
  onConfirm,
}: ConfirmationStepProps) {
  function handleBack(): void {
    void onBack().catch(() => undefined);
  }

  function handleConfirm(): void {
    void onConfirm().catch(() => undefined);
  }

  return (
    <section aria-labelledby="confirmation-step-title" className="space-y-6">
      <div className="space-y-2">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <ShieldCheck className="size-5" />
        </div>

        <h2 id="confirmation-step-title" className="text-xl font-semibold">
          Confirme os dados
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          Revise as informações antes de continuar para o envio dos documentos.
        </p>
      </div>

      <dl className="grid gap-4 rounded-xl border bg-muted/20 p-4 sm:grid-cols-2">
        <div className="space-y-1">
          <dt className="text-xs font-medium text-muted-foreground">CNPJ</dt>

          <dd className="text-sm font-medium">
            {formatCnpj(snapshot.dados.cnpj)}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="text-xs font-medium text-muted-foreground">
            Situação cadastral
          </dt>

          <dd className="flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="size-4" />
            {snapshot.dados.situacaoCadastral ?? "Não informada"}
          </dd>
        </div>

        <div className="space-y-1 sm:col-span-2">
          <dt className="text-xs font-medium text-muted-foreground">
            Razão social
          </dt>

          <dd className="text-sm font-medium">
            {snapshot.dados.razaoSocial ?? "Não informada"}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="text-xs font-medium text-muted-foreground">
            Nome fantasia
          </dt>

          <dd className="text-sm font-medium">
            {snapshot.dados.nomeFantasia ?? "Não informado"}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="text-xs font-medium text-muted-foreground">
            Responsável
          </dt>

          <dd className="text-sm font-medium">
            {snapshot.dados.responsavelNome ?? "Não informado"}
          </dd>
        </div>

        <div className="space-y-1 sm:col-span-2">
          <dt className="text-xs font-medium text-muted-foreground">E-mail</dt>

          <dd className="break-all text-sm font-medium">
            {snapshot.dados.email ?? "Não informado"}
          </dd>
        </div>
      </dl>

      <p className="text-xs leading-5 text-muted-foreground">
        Por segurança, sua senha não é exibida nem armazenada nesta etapa.
      </p>

      {error && (
        <div
          role="alert"
          className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          onClick={handleBack}
        >
          <ArrowLeft className="size-4" />
          Voltar
        </Button>

        <Button type="button" disabled={submitting} onClick={handleConfirm}>
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Confirmando...
            </>
          ) : (
            <>
              <Check className="size-4" />
              Confirmar dados
            </>
          )}
        </Button>
      </div>
    </section>
  );
}
