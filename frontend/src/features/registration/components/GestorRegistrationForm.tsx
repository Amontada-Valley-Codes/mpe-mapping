"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { submitGestorRegistration } from "../gestor-api";
import { gestorRegistrationSchema } from "../schemas/gestor-schema";
import { env } from "@/shared/config/env";
import { Button } from "@/shared/ui/button";
type Fields = z.infer<typeof gestorRegistrationSchema>;
const fields = [
  { name: "responsavelNome", label: "Nome completo", autoComplete: "name" },
  { name: "email", label: "E-mail", type: "email", autoComplete: "email" },
  {
    name: "orgao",
    label: "Órgão ou instituição",
    autoComplete: "organization",
  },
  {
    name: "senha",
    label: "Senha",
    type: "password",
    autoComplete: "new-password",
  },
  {
    name: "confirmarSenha",
    label: "Confirmar senha",
    type: "password",
    autoComplete: "new-password",
  },
] as const;
export function GestorRegistrationForm() {
  const router = useRouter();
  const client = useQueryClient();
  const [complete, setComplete] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Fields>({
    resolver: zodResolver(gestorRegistrationSchema),
    mode: "onBlur",
  });
  const submit = handleSubmit(async (values) => {
    const form = new FormData();
    Object.entries(values).forEach(([k, v]) => form.set(k, v));
    try {
      const result = await submitGestorRegistration({}, form);
      if (result.fieldErrors)
        Object.entries(result.fieldErrors).forEach(([key, message]) =>
          setError(key as keyof Fields, { message }),
        );
      if (result.error) setError("root", { message: result.error });
      if (result.success) {
        setComplete(true);
        client.clear();
        router.replace("/gestor/dashboard");
        router.refresh();
      }
    } catch {
      setError("root", {
        message: "Não foi possível concluir o cadastro. Tente novamente.",
      });
    }
  });
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-3xl font-medium tracking-tight">
        Criar conta de Gestor Público
      </h1>
      <p className="mt-3 mb-7 text-sm leading-6 text-slate-500">
        Cadastre seus dados para acessar as ferramentas de análise do Atlas.
      </p>
      <form noValidate onSubmit={submit} className="grid gap-5">
        {fields.map((field) => (
          <div key={field.name} className="field">
            <label htmlFor={`gestor-${field.name}`}>{field.label}</label>
            <input
              {...register(field.name)}
              id={`gestor-${field.name}`}
              type={"type" in field ? field.type : "text"}
              autoComplete={field.autoComplete}
              aria-invalid={!!errors[field.name]}
              aria-describedby={`gestor-${field.name}-help`}
              disabled={isSubmitting || complete}
            />
            <span id={`gestor-${field.name}-help`}>
              {errors[field.name] ? (
                <span className="field-error" role="alert">
                  {errors[field.name]?.message}
                </span>
              ) : field.name === "senha" ? (
                <span className="text-xs font-normal text-slate-500">
                  Use 8 ou mais caracteres, com maiúscula, minúscula, número e
                  símbolo.
                </span>
              ) : null}
            </span>
          </div>
        ))}
        {errors.root && (
          <p role="alert" className="field-error">
            {errors.root.message}
          </p>
        )}
        {env.USE_MOCK_REGISTRATION && (
          <p className="text-xs leading-5 text-slate-500">
            Acesso temporário de teste. Os dados não criam uma conta real.
          </p>
        )}
        <Button
          type="submit"
          className="h-12 w-full rounded-sm"
          disabled={isSubmitting || complete}
        >
          {complete
            ? "Acessando Gestor Público..."
            : isSubmitting
              ? "Criando acesso..."
              : "Criar conta"}
        </Button>
        <Link
          href="/login?perfil=gestor"
          className="text-center text-sm font-medium text-blue-700"
        >
          Já tenho uma conta
        </Link>
      </form>
    </div>
  );
}
