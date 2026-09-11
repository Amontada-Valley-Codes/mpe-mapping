"use client";

import {
  useEffect,
  useState,
  type FormEvent,
} from "react";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Loader2,
  Pencil,
  Search,
} from "lucide-react";

import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

import {
  CnpjGatewayError,
  type CnpjGateway,
  type CnpjGatewayErrorCode,
} from "@/features/registration/gateways/cnpj-gateway";

import {
  cnpjStepSchema,
  normalizeCnpj,
} from "@/features/registration/schemas/registration-schemas";

import { useCnpjQuery } from "@/features/registration/hooks/use-cnpj-query";

import type { CnpjStepInput } from "@/features/registration/types/registration";

type CnpjFormInput = z.input<typeof cnpjStepSchema>;
type CnpjFormOutput = z.output<typeof cnpjStepSchema>;

type CnpjStepProps = {
  defaultValue?: string;
  submitting: boolean;
  error?: string | null;
  queryGateway?: CnpjGateway | undefined;
  onContinue: (input: CnpjStepInput) => Promise<unknown>;
};

function formatCnpj(value: string): string {
  return normalizeCnpj(value)
    .slice(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(
      /^(\d{2})\.(\d{3})\.(\d{3})(\d)/,
      "$1.$2.$3/$4",
    )
    .replace(
      /^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/,
      "$1.$2.$3/$4-$5",
    );
}

function getQueryButtonLabel(
  loading: boolean,
  failureCode: CnpjGatewayErrorCode | "UNKNOWN" | undefined,
  retrySeconds: number,
): string {
  if (loading) {
    return "Consultando...";
  }

  if (retrySeconds > 0) {
    return `Aguarde ${retrySeconds}s`;
  }

  if (
    failureCode === "SERVICO_CNPJ_INDISPONIVEL" ||
    failureCode === "TIMEOUT" ||
    failureCode === "RESPOSTA_INVALIDA" ||
    failureCode === "UNKNOWN"
  ) {
    return "Tentar novamente";
  }

  if (failureCode === "CNPJ_NAO_ENCONTRADO") {
    return "Consultar novamente";
  }

  return "Consultar CNPJ";
}

export function CnpjStep({
  defaultValue = "",
  submitting,
  error,
  queryGateway,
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

  const {
    company,
    loading,
    failure,
    consult,
    reset: resetQuery,
  } = useCnpjQuery(queryGateway);

  const [retrySeconds, setRetrySeconds] = useState(0);

  useEffect(() => {
    if (retrySeconds <= 0) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setRetrySeconds((currentValue) =>
        Math.max(0, currentValue - 1),
      );
    }, 1_000);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [retrySeconds]);

  const cnpjField = register("cnpj");

  async function consultValidCnpj(
    values: CnpjFormOutput,
  ): Promise<void> {
    try {
      const result = await consult(values.cnpj);

      if (result) {
        setRetrySeconds(0);
      }
    } catch (queryError) {
      if (
        queryError instanceof CnpjGatewayError &&
        queryError.code === "LIMITE_EXCEDIDO"
      ) {
        setRetrySeconds(
          queryError.retryAfterSeconds ?? 30,
        );
      }

      setFocus("cnpj");
    }
  }

  function submitQuery(
    event: FormEvent<HTMLFormElement>,
  ): void {
    event.preventDefault();

    void handleSubmit(consultValidCnpj)(event);
  }

  async function confirmCompany(): Promise<void> {
    if (!company) {
      return;
    }

    await onContinue({
      cnpj: company.cnpj,
    });
  }

  function correctCnpj(): void {
    resetQuery();
    setRetrySeconds(0);

    window.setTimeout(() => {
      setFocus("cnpj");
    });
  }

  const queryButtonLabel = getQueryButtonLabel(
    loading,
    failure?.code,
    retrySeconds,
  );

  return (
    <section
      aria-labelledby="cnpj-step-title"
      className="space-y-6"
    >
      <div className="space-y-2">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Building2 className="size-5" />
        </div>

        <h2
          id="cnpj-step-title"
          className="text-xl font-semibold"
        >
          Informe o CNPJ
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          Consulte os dados públicos da empresa e confirme
          antes de continuar.
        </p>
      </div>

      <form
        className="space-y-5"
        noValidate
        onSubmit={submitQuery}
      >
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
            disabled={
              loading ||
              Boolean(company) ||
              retrySeconds > 0
            }
            aria-invalid={Boolean(errors.cnpj)}
            aria-describedby={
              errors.cnpj
                ? "cnpj-error"
                : "cnpj-help"
            }
            onChange={(event) => {
              event.target.value = formatCnpj(
                event.target.value,
              );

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
            <p
              id="cnpj-help"
              className="text-xs text-muted-foreground"
            >
              A consulta será enviada somente ao backend do
              Atlas.
            </p>
          )}
        </div>

        {!company && (
          <Button
            type="submit"
            disabled={
              loading ||
              submitting ||
              retrySeconds > 0
            }
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Search className="size-4" />
            )}

            {queryButtonLabel}
          </Button>
        )}
      </form>

      {loading && (
        <div
          role="status"
          aria-label="Consultando dados empresariais"
          className="space-y-4 rounded-xl border p-5"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-lg" />

            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
      )}

      {failure && !loading && (
        <div
          role="alert"
          className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <div className="flex gap-2">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />

            <div className="space-y-1">
              <p className="font-medium">
                Não foi possível concluir a consulta
              </p>

              <p>{failure.message}</p>

              {retrySeconds > 0 && (
                <p>
                  Uma nova tentativa será permitida em{" "}
                  {retrySeconds} segundos.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {company && !loading && (
        <section
          aria-labelledby="company-result-title"
          className="space-y-5 rounded-xl border bg-muted/20 p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                <CheckCircle2 className="size-5" />
              </div>

              <div>
                <h3
                  id="company-result-title"
                  className="font-semibold"
                >
                  Dados encontrados
                </h3>

                <p className="text-sm text-muted-foreground">
                  Revise os dados antes de continuar.
                </p>
              </div>
            </div>

            <Badge variant="outline">
              {company.situacaoCadastral}
            </Badge>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted-foreground">
                CNPJ
              </dt>

              <dd className="text-sm">
                {formatCnpj(company.cnpj)}
              </dd>
            </div>

            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted-foreground">
                Nome fantasia
              </dt>

              <dd className="text-sm">
                {company.nomeFantasia}
              </dd>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <dt className="text-xs font-medium text-muted-foreground">
                Razão social
              </dt>

              <dd className="text-sm">
                {company.razaoSocial}
              </dd>
            </div>
          </dl>

          {error && (
            <div
              role="alert"
              className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={correctCnpj}
            >
              <Pencil className="size-4" />
              Corrigir CNPJ
            </Button>

            <Button
              type="button"
              disabled={submitting}
              onClick={() => {
                void confirmCompany();
              }}
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}

              {submitting
                ? "Confirmando..."
                : "Confirmar e continuar"}
            </Button>
          </div>
        </section>
      )}
    </section>
  );
}