"use client";
import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { submitGestorRegistration } from "../gestor-api";
import { env } from "@/shared/config/env";
import { Button } from "@/shared/ui/button";

export function GestorRegistrationForm() {
  const [state, action, pending] = useActionState(submitGestorRegistration, {});
  const client = useQueryClient();
  if (state.success)
    return (
      <div role="status" className="signup-success">
        <ShieldCheck size={36} className="text-blue-600" />
        <p className="eyebrow mt-7">GESTOR PÚBLICO</p>
        <h2>Seu acesso de teste está pronto.</h2>
        <p className="my-6 text-sm leading-7 text-slate-500">
          Você usará a conta temporária de Gestor Público. Os dados preenchidos
          não criam uma conta real e não são armazenados.
        </p>
        <Link className="btn-primary" href="/gestor/dashboard">
          Explorar meu território
          <ArrowRight size={17} />
        </Link>
      </div>
    );
  return (
    <>
      <p className="editorial-label">CADASTRO / GESTOR PÚBLICO</p>
      <h2 className="mt-4 mb-3 text-3xl font-medium tracking-tight">
        Uma nova visão para a sua gestão.
      </h2>
      <p className="mb-6 text-sm leading-7 text-slate-500">
        Apresente-se e conte de onde você acompanha as decisões públicas.
      </p>
      {env.USE_MOCK_REGISTRATION && (
        <p className="mb-6 border-l-2 border-blue-400 bg-blue-50 p-4 text-xs leading-6 text-blue-700">
          Cadastro de teste. Ao concluir, você acessará uma conta temporária;
          nenhuma conta real será criada.
        </p>
      )}
      <form
        action={action}
        onSubmit={() => client.clear()}
        className="grid gap-5 sm:grid-cols-2"
      >
        <label className="field sm:col-span-2">
          Nome completo
          <input
            name="responsavelNome"
            autoComplete="name"
            required
            minLength={3}
          />
        </label>
        <label className="field sm:col-span-2">
          E-mail institucional
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label className="field">
          Órgão ou instituição
          <input
            name="orgao"
            autoComplete="organization"
            required
            minLength={3}
          />
        </label>
        <label className="field">
          Cargo
          <input
            name="cargo"
            autoComplete="organization-title"
            required
            minLength={2}
          />
        </label>
        <label className="field">
          Município
          <input
            name="municipio"
            autoComplete="address-level2"
            required
            minLength={2}
          />
        </label>
        <label className="field">
          Estado (UF)
          <input
            name="uf"
            autoComplete="address-level1"
            required
            minLength={2}
            maxLength={2}
            placeholder="Ex.: CE"
          />
        </label>
        <label className="field">
          Senha
          <input
            name="senha"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
          />
        </label>
        <label className="field">
          Confirmar senha
          <input
            name="confirmarSenha"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
          />
        </label>
        <p className="text-xs leading-6 text-slate-400 sm:col-span-2">
          Use pelo menos 8 caracteres, com maiúscula, minúscula, número e
          símbolo.
        </p>
        {state.error && (
          <p className="field-error sm:col-span-2" role="alert">
            {state.error}
          </p>
        )}
        <Button
          className="h-12 w-full justify-between sm:col-span-2"
          type="submit"
          disabled={pending}
        >
          {pending ? "Validando..." : "Concluir cadastro de teste"}
          <ArrowRight size={17} />
        </Button>
      </form>
    </>
  );
}
