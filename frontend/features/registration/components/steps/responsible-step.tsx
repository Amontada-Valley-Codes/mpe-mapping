"use client";

import { useState, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, Loader2, UserRound } from "lucide-react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { responsibleStepSchema } from "@/features/registration/schemas/registration-schemas";

import type { ResponsibleStepInput } from "@/features/registration/types/registration";

type ResponsibleFormInput = z.input<typeof responsibleStepSchema>;

type ResponsibleFormOutput = z.output<typeof responsibleStepSchema>;

type ResponsibleStepProps = {
  defaultName?: string;
  defaultEmail?: string;
  submitting: boolean;
  error?: string | null;
  onContinue: (input: ResponsibleStepInput) => Promise<unknown>;
};

export function ResponsibleStep({
  defaultName = "",
  defaultEmail = "",
  submitting,
  error,
  onContinue,
}: ResponsibleStepProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<ResponsibleFormInput, unknown, ResponsibleFormOutput>({
    resolver: zodResolver(responsibleStepSchema),
    defaultValues: {
      responsavelNome: defaultName,
      email: defaultEmail,
      senha: "",
      confirmarSenha: "",
    },
    shouldFocusError: true,
  });

  async function submitValidForm(values: ResponsibleFormOutput): Promise<void> {
    try {
      await onContinue(values);
    } catch {
      setFocus("responsavelNome");
    }
  }

  function submitForm(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    void handleSubmit(submitValidForm)(event);
  }

  return (
    <section aria-labelledby="responsible-step-title" className="space-y-6">
      <div className="space-y-2">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <UserRound className="size-5" />
        </div>

        <h2 id="responsible-step-title" className="text-xl font-semibold">
          Dados do responsável
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          Informe quem será responsável pelo acesso da empresa ao Atlas.
        </p>
      </div>

      <form className="space-y-5" noValidate onSubmit={submitForm}>
        <div className="space-y-2">
          <Label htmlFor="responsavelNome">Nome completo</Label>

          <Input
            {...register("responsavelNome")}
            id="responsavelNome"
            type="text"
            autoComplete="name"
            placeholder="Nome do responsável"
            aria-invalid={Boolean(errors.responsavelNome)}
            aria-describedby={
              errors.responsavelNome ? "responsavelNome-error" : undefined
            }
          />

          {errors.responsavelNome && (
            <p
              id="responsavelNome-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {errors.responsavelNome.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>

          <Input
            {...register("email")}
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="nome@empresa.com.br"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
          />

          {errors.email && (
            <p
              id="email-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="senha">Senha</Label>

          <div className="relative">
            <Input
              {...register("senha")}
              id="senha"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Crie uma senha segura"
              className="pr-11"
              aria-invalid={Boolean(errors.senha)}
              aria-describedby={errors.senha ? "senha-error" : "senha-help"}
            />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2"
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              onClick={() => setShowPassword((current) => !current)}
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </Button>
          </div>

          {errors.senha ? (
            <p
              id="senha-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {errors.senha.message}
            </p>
          ) : (
            <p id="senha-help" className="text-xs text-muted-foreground">
              Use pelo menos 8 caracteres, incluindo maiúscula, minúscula,
              número e caractere especial.
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmarSenha">Confirme a senha</Label>

          <div className="relative">
            <Input
              {...register("confirmarSenha")}
              id="confirmarSenha"
              type={showConfirmation ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Digite a senha novamente"
              className="pr-11"
              aria-invalid={Boolean(errors.confirmarSenha)}
              aria-describedby={
                errors.confirmarSenha ? "confirmarSenha-error" : undefined
              }
            />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2"
              aria-label={
                showConfirmation
                  ? "Ocultar confirmação da senha"
                  : "Mostrar confirmação da senha"
              }
              onClick={() => setShowConfirmation((current) => !current)}
            >
              {showConfirmation ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </Button>
          </div>

          {errors.confirmarSenha && (
            <p
              id="confirmarSenha-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {errors.confirmarSenha.message}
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

        {/* Div pai adicionada aqui para empurrar o botão para a direita */}
        <div className="flex sm:justify-end w-full">
          <Button
            type="submit"
            className="w-full sm:w-auto"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Salvando...
              </>
            ) : (
              "Continuar"
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
