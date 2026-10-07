"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, Loader2, Plus, Tags, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { cnaesStepSchema } from "@/features/registration/schemas/registration-schemas";
import type { CnaesStepInput } from "@/features/registration/types/registration";

type CnaeStepProps = {
  defaultValue?: string[];
  submitting: boolean;
  error?: string | null;
  onBack: () => Promise<unknown>;
  onContinue: (input: CnaesStepInput) => Promise<unknown>;
};

function formatCnae(valor: string): string {
  const numeros = valor.replace(/\D/g, "").slice(0, 7);

  return numeros.replace(/^(\d{4})(\d{1})(\d{0,2})$/, (_, a, b, c) =>
    c ? `${a}-${b}/${c}` : b ? `${a}-${b}` : a,
  );
}

export function CnaeStep({
  defaultValue = [],
  submitting,
  error,
  onBack,
  onContinue,
}: CnaeStepProps) {
  const [cnaes, setCnaes] = useState<string[]>(defaultValue);
  const [valorAtual, setValorAtual] = useState("");
  const [erroLocal, setErroLocal] = useState<string | null>(null);

  function adicionarCnae(): void {
    const formatado = formatCnae(valorAtual);
    const numeros = formatado.replace(/\D/g, "");

    if (numeros.length !== 7) {
      setErroLocal("Informe um CNAE com 7 dígitos (ex.: 4711-3/02).");
      return;
    }

    if (cnaes.includes(formatado)) {
      setErroLocal("Este CNAE já foi adicionado.");
      return;
    }

    setCnaes((atual) => [...atual, formatado]);
    setValorAtual("");
    setErroLocal(null);
  }

  function removerCnae(cnae: string): void {
    setCnaes((atual) => atual.filter((item) => item !== cnae));
  }

  function handleAdicionar(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    adicionarCnae();
  }

  async function handleContinuar(): Promise<void> {
    const resultado = cnaesStepSchema.safeParse({ cnaes });

    if (!resultado.success) {
      setErroLocal(resultado.error.issues[0]?.message ?? "CNAEs inválidos.");
      return;
    }

    await onContinue({ cnaes: resultado.data.cnaes });
  }

  return (
    <section aria-labelledby="cnae-step-title" className="space-y-6">
      <div className="space-y-2">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Tags className="size-5" />
        </div>

        <h2 id="cnae-step-title" className="text-xl font-semibold">
          Configure os CNAEs de interesse
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          Sua empresa receberá alertas de oportunidades compatíveis com estes CNAEs.
          Adicione ao menos um.
        </p>
      </div>

      <form className="flex items-end gap-2" onSubmit={handleAdicionar} noValidate>
        <div className="flex-1 space-y-2">
          <Label htmlFor="cnae-input">CNAE</Label>

          <Input
            id="cnae-input"
            value={valorAtual}
            placeholder="0000-0/00"
            inputMode="numeric"
            maxLength={9}
            onChange={(event) => setValorAtual(formatCnae(event.target.value))}
            aria-describedby={erroLocal ? "cnae-erro" : undefined}
            aria-invalid={Boolean(erroLocal)}
          />
        </div>

        <Button type="submit" variant="outline" className="gap-2">
          <Plus className="size-4" />
          Adicionar
        </Button>
      </form>

      {erroLocal ? (
        <p id="cnae-erro" role="alert" className="text-sm text-destructive">
          {erroLocal}
        </p>
      ) : null}

      <ul className="flex flex-wrap gap-2" aria-label="CNAEs adicionados">
        {cnaes.length === 0 ? (
          <li className="text-sm text-muted-foreground">Nenhum CNAE adicionado ainda.</li>
        ) : (
          cnaes.map((cnae) => (
            <li key={cnae}>
              <Badge variant="secondary" className="gap-1.5 py-1.5 pl-3 pr-1.5 text-sm">
                {cnae}
                <button
                  type="button"
                  onClick={() => removerCnae(cnae)}
                  aria-label={`Remover CNAE ${cnae}`}
                  className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                >
                  <X className="size-3.5" />
                </button>
              </Badge>
            </li>
          ))
        )}
      </ul>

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
          {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Continuar
        </Button>
      </div>
    </section>
  );
}
