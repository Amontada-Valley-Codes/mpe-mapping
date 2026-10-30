"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  CircleAlert,
  Eye,
  EyeOff,
} from "lucide-react";
import { loginAction, demoLoginAction } from "@/features/auth/server/actions";
import { env } from "@/shared/config/env";
import { ROLE_LABEL } from "@/shared/config/navigation";
import type { Role } from "@/shared/types/auth";

const field =
  "min-h-[54px] w-full rounded-xl border-[1.5px] bg-white px-4 text-[17px] text-ink outline-none focus:border-ink focus:ring-2 focus:ring-[#91b9e7]";

export function LoginForm({
  initialRole = "empresa",
  next,
}: {
  initialRole?: Role;
  /** Página para voltar depois do login (validada no servidor). */
  next?: string;
}) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  const client = useQueryClient();
  const [visible, setVisible] = useState(false);
  const [forgot, setForgot] = useState(false);
  const error = state?.error;
  const border = error ? "border-[#b42318]" : "border-[#c9d5e0]";

  return (
    <div className="flex w-full max-w-[440px] flex-col gap-4">
      <div>
        <p className="mb-2 text-sm font-bold tracking-[0.14em] text-[#3d5466]">
          SEU PRÓXIMO MOVIMENTO
        </p>
        <h1 className="text-[34px] leading-tight font-extrabold tracking-[-0.02em] sm:text-4xl">
          Bom ter você aqui.
        </h1>
        <p className="mt-2 text-[17px] text-[#22394a]">
          Entre para continuar no Atlas. Empresas e gestores usam o mesmo
          acesso.
        </p>
      </div>

      <form
        onSubmit={() => client.clear()}
        action={action}
        className="flex flex-col gap-4"
      >
        {next && <input type="hidden" name="next" value={next} />}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-[#f3c9c5] bg-[#fde8e7] px-4 py-3.5 text-[15px] text-[#7a1a12]"
          >
            <CircleAlert size={20} aria-hidden className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="text-[15px] font-semibold">
            E-mail
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@empresa.com.br"
            required
            aria-invalid={!!error}
            className={`${field} ${border}`}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="login-senha" className="text-[15px] font-semibold">
              Senha
            </label>
            <button
              type="button"
              aria-expanded={forgot}
              aria-controls="esqueci"
              onClick={() => setForgot(!forgot)}
              className="min-h-11 text-[15px] font-semibold underline-offset-4 hover:underline"
            >
              Esqueci minha senha
            </button>
          </div>
          <div className="relative">
            <input
              id="login-senha"
              name="senha"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              required
              aria-invalid={!!error}
              className={`${field} ${border} pr-14`}
            />
            <button
              type="button"
              aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
              className="absolute top-[5px] right-[5px] inline-flex size-11 items-center justify-center rounded-[10px] text-[#3d5466] hover:bg-[#eef4fb]"
            >
              {visible ? (
                <EyeOff size={20} aria-hidden />
              ) : (
                <Eye size={20} aria-hidden />
              )}
            </button>
          </div>
          {forgot && (
            <p
              id="esqueci"
              role="status"
              className="rounded-xl bg-[#f6f9fb] px-4 py-3 text-[15px] text-[#22394a]"
            >
              A troca de senha pelo e-mail ainda não está disponível nesta
              versão do Atlas. Se precisar, fale com quem administra o seu
              acesso.
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-14 items-center justify-between rounded-xl bg-ink px-5 text-[17px] font-extrabold text-white hover:bg-[#123a52] disabled:opacity-70"
        >
          {pending ? "Entrando…" : "Entrar na plataforma"}
          <ArrowRight size={20} aria-hidden />
        </button>
        <p className="text-center text-base text-[#22394a]">
          Novo por aqui?{" "}
          <Link
            href="/cadastro"
            className="font-bold text-ink underline underline-offset-4 hover:text-[#0b4fb3]"
          >
            Criar conta
          </Link>
        </p>
      </form>

      {/*       <div className="flex items-center gap-3 text-[15px] text-[#3d5466]">
        <span aria-hidden className="h-px flex-1 bg-line" />
        ou
        <span aria-hidden className="h-px flex-1 bg-line" />
      </div> */}
      {/*       <Link
        href="/#busca"
        className="inline-flex min-h-[52px] items-center justify-center rounded-xl border-[1.5px] border-[#c9d5e0] text-base font-bold hover:border-ink"
      >
        Consultar um município sem entrar
      </Link> */}

      {env.USE_MOCK_AUTH && (
        <details className="group rounded-[14px] border border-line bg-[#f6f9fb]">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-[14px] px-3.5 text-[15px] font-bold [&::-webkit-details-marker]:hidden">
            Entrar com uma conta de teste
            <ChevronDown
              size={18}
              aria-hidden
              className="transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="flex flex-col gap-2 px-3.5 pb-3.5">
            <div className="flex flex-wrap gap-2">
              {[
                initialRole,
                ...(
                  ["empresa", "gestor", "admin", "cadastrado"] as Role[]
                ).filter((r) => r !== initialRole),
              ].map((role) => (
                <form
                  onSubmit={() => client.clear()}
                  action={demoLoginAction}
                  key={role}
                >
                  <input type="hidden" name="role" value={role} />
                  {next && <input type="hidden" name="next" value={next} />}
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center rounded-[10px] border-[1.5px] border-[#c9d5e0] bg-white px-3.5 text-[15px] font-bold hover:border-ink"
                  >
                    {ROLE_LABEL[role]}
                  </button>
                </form>
              ))}
            </div>
            <p className="text-sm text-[#3d5466]">
              Ou digite empresa@, gestor@, admin@ ou gratis@atlas.com com a
              senha 123456.
            </p>
          </div>
        </details>
      )}
    </div>
  );
}
