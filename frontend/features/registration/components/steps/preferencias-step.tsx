"use client";

import { AlertCircle, ArrowLeft, Bell, CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { preferenciasStepSchema } from "@/features/registration/schemas/registration-schemas";
import type { PreferenciasStepInput } from "@/features/registration/types/registration";

type PreferenciasStepProps = {
  defaultValue?: number;
  submitting: boolean;
  error?: string | null;
  onBack: () => Promise<unknown>;
  onContinue: (input: PreferenciasStepInput) => Promise<unknown>;
};

export function PreferenciasStep({
  defaultValue = 10,
  submitting,
  error,
  onBack,
  onContinue,
}: PreferenciasStepProps) {
  const [limite, setLimite] = useState(String(defaultValue));
  const [erroLocal, setErroLocal] = useState<string | null>(null);

  async function handleContinuar(): Promise<void> {
    const resultado = preferenciasStepSchema.safeParse({
      limiteDiarioDigest: Number(limite),
    });

    if (!resultado.success) {
      setErroLocal(resultado.error.issues[0]?.message ?? "Valor inválido.");
      return;
    }

    setErroLocal(null);
    await onContinue(resultado.data);
  }

  return (
    <section aria-labelledby="preferencias-step-title" className="space-y-6">
      <div className="space-y-2">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Bell className="size-5" />
        </div>

        <h2 id="preferencias-step-title" className="text-xl font-semibold">
          Preferências de alertas
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          Oportunidades de dispensa geram um alerta individual e imediato, sem limite
          diário. Pregões e PCAs são agrupados em um resumo diário, ordenado pelo
          fechamento mais próximo.
        </p>
      </div>

      <div className="space-y-2 rounded-xl border p-4">
        <Label htmlFor="limite-digest">
          Limite de oportunidades no resumo diário (pregão/PCA)
        </Label>

        <Input
          id="limite-digest"
          type="number"
          min={1}
          max={50}
          value={limite}
          onChange={(event) => setLimite(event.target.value)}
          className="max-w-32"
          aria-describedby="limite-digest-ajuda"
        />

        <p id="limite-digest-ajuda" className="text-xs text-muted-foreground">
          Você pode alterar este limite depois, em Configurações.
        </p>
      </div>

      {erroLocal ? (
        <p role="alert" className="text-sm text-destructive">
          {erroLocal}
        </p>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p>{error}</p>
        </div>
      ) : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          onClick={() => void onBack().catch(() => undefined)}
        >
          <ArrowLeft className="size-4" />
          Voltar
        </Button>

        <Button
          type="button"
          disabled={submitting}
          onClick={() => void handleContinuar()}
        >
          {submitting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <CheckCircle2 className="size-4" />
          )}
          Enviar cadastro
        </Button>
      </div>
    </section>
  );
}
