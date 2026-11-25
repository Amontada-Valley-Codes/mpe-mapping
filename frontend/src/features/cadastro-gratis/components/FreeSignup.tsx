"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { getMunicipalities } from "@/features/analytics/api/live";
import { MunicipalitySelect } from "@/features/analytics/components/MunicipalitySelect";
import {
  authButton,
  authField,
  authFieldBorder,
  authLabel,
} from "@/shared/ui/auth-form";
import { RequisitosSenha } from "@/shared/components/RequisitosSenha";
import { signUpFree, type SignupInput } from "../api";

const field = `${authField} ${authFieldBorder}`;

/** Depois de confirmar o e-mail, quem veio pelo Gestor Público segue para assinar. */
export const DESTINO_DEPOIS_DE_CONFIRMAR = "atlas-destino-confirmacao";

/** Para onde vai quem acabou de criar a conta grátis. */
function destino(plano?: "gestor") {
  return plano === "gestor" ? "/assinar" : "/poder-publico";
}

/** Conta grátis: nome, e-mail, senha e o município que a pessoa vai acompanhar. */
export function FreeSignup({ plano }: { plano?: "gestor" }) {
  const [form, setForm] = useState<SignupInput>({
    nome: "",
    email: "",
    senha: "",
    codigoMunicipio: "",
  });
  const [confirmar, setConfirmar] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{
    message: string;
    field?: keyof SignupInput | "confirmar";
  }>();

  // Mesma chave da página inicial e do painel: o cache guarda a resposta da
  // API como veio ({ data: { elements } }) e cada tela adapta com `select`.
  // Guardar aqui uma lista já pronta quebrava quem chegava pela página
  // inicial (o cache trazia o outro formato) e vice-versa.
  const municipalities = useQuery({
    queryKey: ["atlas-live", "municipalities"],
    staleTime: 3_600_000,
    queryFn: async () => {
      const r = await getMunicipalities();
      if (!r.ok) throw new Error(r.message);
      return r.data;
    },
    select: (d) => d.data.elements,
  });

  const set = <K extends keyof SignupInput>(k: K, v: SignupInput[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (error?.field === k) setError(undefined);
  };
  const invalid = (k: keyof SignupInput | "confirmar") =>
    error?.field === k || undefined;

  return (
    <form
      // POST: se enviar antes do JS carregar, a senha não vai para o endereço.
      method="post"
      noValidate
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (form.senha !== confirmar) {
          setError({ message: "As senhas não são iguais.", field: "confirmar" });
          return;
        }
        setSending(true);
        setError(undefined);
        const r = await signUpFree({ ...form, plano });
        if (r.ok) {
          // Navegação completa: o cabeçalho e o painel já leem a sessão nova.
          window.location.assign(
            r.entrou
              ? destino(plano)
              : `/login?next=${encodeURIComponent(destino(plano))}`,
          );
          return;
        }
        setSending(false);
        setError({ message: r.message, field: r.field });
      }}
    >
      <header>
        <h1 className="text-[34px] leading-tight font-extrabold tracking-[-0.02em] sm:text-4xl">
          {plano === "gestor" ? "Criar conta de gestor" : "Criar conta grátis"}
        </h1>
        <p className="mt-2 text-[17px] text-ink-2">
          {plano === "gestor"
            ? "Crie a conta e, logo depois, assine para liberar todos os municípios."
            : "Valor por porte, quanto fica na cidade e em que a prefeitura gasta. Sem custo."}
        </p>
      </header>

      <label className={`flex flex-col gap-1.5 ${authLabel}`}>
        Nome
        <input
          className={field}
          autoComplete="name"
          value={form.nome}
          aria-invalid={invalid("nome")}
          onChange={(e) => set("nome", e.target.value)}
        />
      </label>
      <label className={`flex flex-col gap-1.5 ${authLabel}`}>
        E-mail
        <input
          className={field}
          type="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          aria-invalid={invalid("email")}
          onChange={(e) => set("email", e.target.value)}
        />
      </label>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="senha-gratis" className={authLabel}>
          Senha
        </label>
        <div className="relative">
          <input
            id="senha-gratis"
            className={`${field} pr-14`}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={form.senha}
            aria-invalid={invalid("senha")}
            aria-describedby="senha-ajuda"
            onChange={(e) => set("senha", e.target.value)}
          />
          <button
            type="button"
            aria-label={showPassword ? "Esconder senha" : "Mostrar senha"}
            onClick={() => setShowPassword((v) => !v)}
            className="absolute top-[5px] right-[5px] inline-flex size-11 items-center justify-center rounded-lg text-ink-3 hover:bg-[#eef4fb]"
          >
            {showPassword ? (
              <EyeOff size={20} aria-hidden />
            ) : (
              <Eye size={20} aria-hidden />
            )}
          </button>
        </div>
        <RequisitosSenha id="senha-ajuda" senha={form.senha} />
      </div>
      <label className={`flex flex-col gap-1.5 ${authLabel}`}>
        Confirme a senha
        <input
          className={field}
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={confirmar}
          aria-invalid={invalid("confirmar")}
          onChange={(e) => {
            setConfirmar(e.target.value);
            if (error?.field === "confirmar") setError(undefined);
          }}
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <MunicipalitySelect
          municipalities={municipalities.data ?? []}
          value={form.codigoMunicipio}
          onChange={(v) => set("codigoMunicipio", v)}
          disabled={municipalities.isPending}
          label={plano === "gestor" ? "Seu município (opcional)" : "Seu município"}
          large
          placeholder={
            municipalities.isPending ? "Carregando…" : "Escolha o município"
          }
        />
        {municipalities.isError ? (
          <p role="alert" className="text-sm text-danger">
            Não foi possível carregar a lista de municípios.{" "}
            <button
              type="button"
              className="inline-flex min-h-11 items-center font-semibold underline"
              onClick={() => void municipalities.refetch()}
            >
              Tentar novamente
            </button>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {plano === "gestor"
              ? "Pode deixar em branco: o Gestor Público vê todos os municípios. Escolher um só serve para abrir o painel nele."
              : "A conta grátis mostra os dados deste município. Para ver todos, há o plano Gestor Público."}
          </p>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        Ao criar a conta, você aceita os Termos e a Política de Privacidade
        (versão 1.0), conforme a LGPD.
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-[#fdecec] p-3 text-[15px] font-semibold text-[#9b1c1c]"
        >
          {error.message}
          {error.field === "email" && (
            <>
              {" "}
              <Link href="/login" className="underline">
                Entrar
              </Link>
            </>
          )}
        </p>
      )}

      <button
        type="submit"
        disabled={sending}
        className={authButton}
      >
        {sending
          ? "Criando a conta…"
          : plano === "gestor"
            ? "Criar conta e assinar"
            : "Criar conta grátis"}
        <ArrowRight size={20} aria-hidden />
      </button>
      <p className="text-center text-base text-ink-2">
        Já tem conta?{" "}
        <Link
          href="/login"
          className="font-bold text-ink underline underline-offset-4 hover:text-info"
        >
          Entrar
        </Link>
      </p>
    </form>
  );
}
