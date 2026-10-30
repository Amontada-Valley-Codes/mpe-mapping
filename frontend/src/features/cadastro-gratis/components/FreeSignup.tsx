"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { getMunicipalities } from "@/features/analytics/api/live";
import { MunicipalitySelect } from "@/features/analytics/components/MunicipalitySelect";
import { titleCase } from "@/features/analytics/gestor-contracts";
import { signUpFree, type SignupInput } from "../api";

const field =
  "h-12 w-full rounded-[10px] border border-[#a9b8c6] bg-white px-3 text-base text-ink outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/20 aria-invalid:border-[#b42318]";

/** Depois de confirmar o e-mail, quem veio pelo Gestor Público segue para assinar. */
export const DESTINO_DEPOIS_DE_CONFIRMAR = "atlas-destino-confirmacao";

/** Conta grátis: nome, e-mail, senha e o município que a pessoa vai acompanhar. */
export function FreeSignup({ plano }: { plano?: "gestor" }) {
  const [form, setForm] = useState<SignupInput>({
    nome: "",
    email: "",
    senha: "",
    codigoMunicipio: "",
    aceitaAlertas: true,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ message: string; field?: keyof SignupInput }>();
  const [sentTo, setSentTo] = useState<string>();

  const municipalities = useQuery({
    queryKey: ["atlas-live", "municipalities"],
    staleTime: 3_600_000,
    queryFn: async () => {
      const r = await getMunicipalities();
      if (!r.ok) throw new Error(r.message);
      return r.data.data.elements.map((m) => ({
        ...m,
        nome_municipio:
          m.nome_municipio === m.nome_municipio.toUpperCase()
            ? titleCase(m.nome_municipio)
            : m.nome_municipio,
      }));
    },
  });

  const set = <K extends keyof SignupInput>(k: K, v: SignupInput[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (error?.field === k) setError(undefined);
  };
  const invalid = (k: keyof SignupInput) => error?.field === k || undefined;

  if (sentTo)
    return (
      <div role="status" className="flex flex-col items-start gap-3">
        <span className="grid size-12 place-items-center rounded-full bg-tint text-[#084aa8]">
          <MailCheck size={24} aria-hidden />
        </span>
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">
          Confira o seu e-mail
        </h1>
        <p className="text-[17px] text-[#22394a]">
          Enviamos um link para <strong>{sentTo}</strong>. Abra o link para
          confirmar e ativar a conta. Ele vale por 24 horas.
          {plano === "gestor" &&
            " Depois de confirmar, você segue para a assinatura do Gestor Público."}
        </p>
        <p className="text-[15px] text-muted-foreground">
          Não chegou? Veja a caixa de spam ou{" "}
          <button
            type="button"
            className="inline-flex min-h-11 items-center font-semibold underline"
            onClick={() => setSentTo(undefined)}
          >
            corrija o e-mail
          </button>
          .
        </p>
      </div>
    );

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setSending(true);
        setError(undefined);
        const r = await signUpFree(form);
        setSending(false);
        if (r.ok) {
          try {
            if (plano === "gestor")
              localStorage.setItem(DESTINO_DEPOIS_DE_CONFIRMAR, "/assinar");
            else localStorage.removeItem(DESTINO_DEPOIS_DE_CONFIRMAR);
          } catch {
            // Sem armazenamento local: depois de confirmar, vai para o painel.
          }
          setSentTo(form.email.trim());
        }
        else setError({ message: r.message, field: r.field });
      }}
    >
      <header className="flex flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] sm:text-[32px]">
          {plano === "gestor" ? "Criar conta de gestor" : "Criar conta grátis"}
        </h1>
        <p className="text-[17px] text-[#22394a]">
          {plano === "gestor"
            ? "Começa grátis com o seu município. Depois de confirmar o e-mail, você assina e libera todos os municípios."
            : "Valor por porte, quanto fica na cidade e em que a prefeitura gasta. Sem custo."}
        </p>
        <p className="text-[15px] text-[#3d5466]">
          Já tem conta?{" "}
          <Link href="/login" className="inline-flex min-h-11 items-center font-bold text-ink underline">
            Entrar
          </Link>
        </p>
      </header>

      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Nome
        <input
          className={field}
          autoComplete="name"
          value={form.nome}
          aria-invalid={invalid("nome")}
          onChange={(e) => set("nome", e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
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
        <label htmlFor="senha-gratis" className="text-sm font-semibold">
          Senha
        </label>
        <div className="relative">
          <input
            id="senha-gratis"
            className={`${field} pr-12`}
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
            className="absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-[10px] text-[#3d5466] hover:text-ink"
          >
            {showPassword ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
          </button>
        </div>
        <p id="senha-ajuda" className="text-sm text-muted-foreground">
          Pelo menos 8 caracteres.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <MunicipalitySelect
          municipalities={municipalities.data ?? []}
          value={form.codigoMunicipio}
          onChange={(v) => set("codigoMunicipio", v)}
          disabled={municipalities.isPending}
          label="Seu município"
          placeholder={municipalities.isPending ? "Carregando…" : "Escolha o município"}
        />
        {municipalities.isError ? (
          <p role="alert" className="text-sm text-[#b42318]">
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
            A conta grátis mostra os dados deste município. Para ver todos, há o
            plano Gestor Público.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px]">
          <input
            type="checkbox"
            checked={form.aceitaAlertas}
            onChange={(e) => set("aceitaAlertas", e.target.checked)}
            className="mt-0.5 size-5 flex-none accent-[#001e2d]"
          />
          Quero receber alertas por e-mail quando chegarem dados novos do meu
          município.
        </label>
        <p className="text-sm text-muted-foreground">
          Ao criar a conta, você aceita os Termos e a Política de Privacidade
          (versão 1.0), conforme a LGPD. Dá para desligar os alertas pelo link
          no fim de cada e-mail.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-[#fdecec] p-3 text-[15px] font-semibold text-[#9b1c1c]">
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

      <button type="submit" disabled={sending} className="ds-btn ds-btn-primary min-h-12">
        {sending ? "Criando a conta…" : "Criar conta grátis"}
      </button>
      <p className="text-center text-sm text-muted-foreground">
        Enviaremos um link para confirmar o seu e-mail.
      </p>
    </form>
  );
}
