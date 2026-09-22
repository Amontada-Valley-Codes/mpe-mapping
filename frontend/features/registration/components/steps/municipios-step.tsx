"use client";

import { AlertCircle, ArrowLeft, Loader2, MapPin } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { useMunicipios } from "@/features/municipalities/hooks/use-municipios";
import { municipiosStepSchema } from "@/features/registration/schemas/registration-schemas";
import type {
  MunicipioInteresse,
  MunicipiosStepInput,
} from "@/features/registration/types/registration";

type MunicipiosStepProps = {
  defaultValue?: MunicipioInteresse[];
  submitting: boolean;
  error?: string | null;
  onBack: () => Promise<unknown>;
  onContinue: (input: MunicipiosStepInput) => Promise<unknown>;
};

export function MunicipiosStep({
  defaultValue = [],
  submitting,
  error,
  onBack,
  onContinue,
}: MunicipiosStepProps) {
  const { municipios, carregando, erro: erroMunicipios } = useMunicipios();
  const [selecionados, setSelecionados] = useState<Record<string, MunicipioInteresse>>(
    Object.fromEntries(defaultValue.map((municipio) => [municipio.codigoIbge, municipio])),
  );
  const [erroLocal, setErroLocal] = useState<string | null>(null);

  function alternar(codigoIbge: string, nome: string): void {
    setSelecionados((atual) => {
      const proximo = { ...atual };

      if (proximo[codigoIbge]) {
        delete proximo[codigoIbge];
      } else {
        proximo[codigoIbge] = { codigoIbge, nome };
      }

      return proximo;
    });
  }

  async function handleContinuar(): Promise<void> {
    const municipiosInteresse = Object.values(selecionados);
    const resultado = municipiosStepSchema.safeParse({ municipiosInteresse });

    if (!resultado.success) {
      setErroLocal(
        resultado.error.issues[0]?.message ?? "Selecione ao menos um município.",
      );
      return;
    }

    setErroLocal(null);
    await onContinue({ municipiosInteresse: resultado.data.municipiosInteresse });
  }

  return (
    <section aria-labelledby="municipios-step-title" className="space-y-6">
      <div className="space-y-2">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <MapPin className="size-5" />
        </div>

        <h2 id="municipios-step-title" className="text-xl font-semibold">
          Municípios de interesse
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          Sua empresa será avisada sobre oportunidades publicadas nestes municípios.
        </p>
      </div>

      {carregando ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, indice) => (
            <Skeleton key={indice} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      ) : erroMunicipios ? (
        <p role="alert" className="text-sm text-destructive">
          {erroMunicipios}
        </p>
      ) : (
        <fieldset className="grid gap-2 sm:grid-cols-2" aria-label="Municípios disponíveis">
          {municipios.map((municipio) => {
            const codigo = municipio.codigo_municipio_ibge ?? municipio.codigo_municipio;
            const marcado = Boolean(selecionados[codigo]);

            return (
              <label
                key={codigo}
                className="flex items-center gap-2.5 rounded-lg border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={marcado}
                  onChange={() => alternar(codigo, municipio.nome_municipio)}
                />
                {municipio.nome_municipio}
              </label>
            );
          })}
        </fieldset>
      )}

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
          {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Continuar
        </Button>
      </div>
    </section>
  );
}
