"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { loginAction, demoLoginAction } from "@/features/auth/server/actions";
import { env } from "@/shared/config/env";
import { Button } from "@/shared/ui/button";
import { ROLE_LABEL } from "@/shared/config/navigation";
import type { Role } from "@/shared/types/auth";
export function LoginForm({ initialRole = "empresa" }: { initialRole?: Role }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  const client = useQueryClient();
  const [visible, setVisible] = useState(false);
  return (
    <div className="w-full max-w-md">
      <p className="eyebrow">SEU PRÓXIMO MOVIMENTO</p>
      <h1 className="text-4xl font-medium tracking-tight">
        Bom ter você aqui.
      </h1>
      <p className="mt-4 mb-8 text-sm leading-7 text-slate-500">
        Acesse sua conta para continuar explorando o Atlas.
      </p>
      <form
        onSubmit={() => client.clear()}
        action={action}
        className="space-y-5"
      >
        <label className="field">
          E-mail
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@empresa.com.br"
            required
          />
        </label>
        <label className="field">
          Senha
          <div className="relative">
            <input
              name="senha"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Sua senha"
              required
              className="!pr-12"
            />
            <button
              type="button"
              className="absolute top-3 right-3 text-slate-400"
              aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </label>
        {state?.error && (
          <p role="alert" className="field-error">
            {state.error}
          </p>
        )}
        <Button
          type="submit"
          disabled={pending}
          className="h-12 w-full justify-between px-4"
        >
          {pending ? "Entrando..." : "Entrar na plataforma"}
          <ArrowRight size={17} />
        </Button>
      </form>
      <p className="mt-6 text-center text-xs text-slate-500">
        Ainda não tem acesso ao Atlas?{" "}
        <Link href="/cadastro" className="font-medium text-blue-600">
          Criar conta
        </Link>
      </p>
      {env.USE_MOCK_AUTH && (
        <div className="mt-9 border-t pt-6">
          <p className="mb-3 text-[10px] tracking-widest text-slate-400">
            ACESSOS TEMPORÁRIOS PARA TESTES
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              initialRole,
              ...(["empresa", "gestor", "admin"] as Role[]).filter(
                (r) => r !== initialRole,
              ),
            ].map((role) => (
              <form
                onSubmit={() => client.clear()}
                action={demoLoginAction}
                key={role}
              >
                <input type="hidden" name="role" value={role} />
                <Button type="submit" variant="outline" size="sm">
                  {ROLE_LABEL[role]} ↗
                </Button>
              </form>
            ))}
          </div>
          <p className="mt-3 text-[10px] leading-5 text-slate-400">
            Login: empresa@atlas.com, gestor@atlas.com ou admin@atlas.com. Senha
            dos três acessos: 123456.
          </p>
        </div>
      )}
    </div>
  );
}
