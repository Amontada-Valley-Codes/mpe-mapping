"use client";

import type { FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Building2, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  cnpjStepSchema,
  normalizeCnpj,
} from "@/features/registration/schemas/registration-schemas";

import type { CnpjStepInput } from "@/features/registration/types/registration";

type CnpjFormInput = z.input<typeof cnpjStepSchema>;
type CnpjFormOutput = z.output<typeof cnpjStepSchema>;

type CnpjStepProps = {
  defaultValue?: string;
  submitting: boolean;
  error?: string | null;
  onContinue: (input: CnpjStepInput) => Promise<unknown>;
};

function formatCnpj(value: string): string {
  return normalizeCnpj(value)
    .slice(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3/$4")
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/, "$1.$2.$3/$4-$5");
}

export function CnpjStep({
  defaultValue = "",
  submitting,
  error,
  onContinue,
}: CnpjStepProps) {
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<CnpjFormInput, unknown, CnpjFormOutput>({
    resolver: zodResolver(cnpjStepSchema),
    defaultValues: {
      cnpj: formatCnpj(defaultValue),
    },
    shouldFocusError: true,
  });

  const cnpjField = register("cnpj");

  async function submitValidForm(values: CnpjFormOutput): Promise<void> {
    try {
      await onContinue(values);
    } catch {
      setFocus("cnpj");
    }
  }

  function submitForm(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    void handleSubmit(submitValidForm)(event);
  }

  return (
    <section aria-labelledby="cnpj-step-title" className="space-y-6">
      <div className="space-y-2">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Building2 className="size-5" />
        </div>

        <h2 id="cnpj-step-title" className="text-xl font-semibold">
          Informe o CNPJ
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          Digite o CNPJ para identificarmos os dados públicos da empresa.
        </p>
      </div>

      <form className="space-y-5" noValidate onSubmit={submitForm}>
        <div className="space-y-2">
          <Label htmlFor="cnpj">CNPJ</Label>

          <Input
            {...cnpjField}
            id="cnpj"
            type="text"
            inputMode="numeric"
            autoComplete="organization"
            placeholder="00.000.000/0000-00"
            maxLength={18}
            aria-invalid={Boolean(errors.cnpj)}
            aria-describedby={errors.cnpj ? "cnpj-error" : "cnpj-help"}
            onChange={(event) => {
              event.target.value = formatCnpj(event.target.value);

              void cnpjField.onChange(event);
            }}
          />

          {errors.cnpj ? (
            <p
              id="cnpj-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {errors.cnpj.message}
            </p>
          ) : (
            <p id="cnpj-help" className="text-xs text-muted-foreground">
              Utilizaremos somente os dados públicos vinculados ao CNPJ.
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <Button
          type="submit"
          className="w-full sm:w-auto"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Consultando...
            </>
          ) : (
            "Continuar"
          )}
        </Button>
      </form>
    </section>
  );
}
