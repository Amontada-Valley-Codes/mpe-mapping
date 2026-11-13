"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, TriangleAlert } from "lucide-react";
import { RequisitosSenha } from "@/shared/components/RequisitosSenha";
import { authButton, authField, authFieldBorder, authLabel } from "@/shared/ui/auth-form";
import {
  confirmEmail,
  requestPasswordReset,
  resetPassword,
  unsubscribe,
  type Result,
} from "../api";
import { DESTINO_DEPOIS_DE_CONFIRMAR } from "./FreeSignup";

function Outcome({
  result,
  ok,
  children,
}: {
  result: Result;
  ok: { title: string; text: string };
  children?: React.ReactNode;
}) {
  return result.ok ? (
    <div role="status" className="flex flex-col items-start gap-3">
      <CheckCircle2 size={32} aria-hidden className="text-success" />
      <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">{ok.title}</h1>
      <p className="text-[17px] text-ink-2">{ok.text}</p>
      {children}
    </div>
  ) : (
    <div role="alert" className="flex flex-col items-start gap-3">
      <TriangleAlert size={32} aria-hidden className="text-[#a86a00]" />
      <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Não deu certo</h1>
      <p className="text-[17px] text-ink-2">{result.message}</p>
    </div>
  );
}

// O token é de uso único: se o efeito rodar duas vezes (modo estrito do React
// em dev), as duas leituras usam a mesma chamada.
const confirmations = new Map<string, Promise<Result>>();

/** Abre pelo link do e-mail e confirma na hora. */
export function ConfirmEmail({ token }: { token: string }) {
  const [result, setResult] = useState<Result>();
  // O botão só aparece depois da confirmação (nunca no primeiro render), então
  // ler o navegador aqui não muda o HTML do servidor.
  const [destino] = useState(() => {
    try {
      return typeof window !== "undefined" &&
        localStorage.getItem(DESTINO_DEPOIS_DE_CONFIRMAR) === "/assinar"
        ? "/assinar"
        : "/poder-publico";
    } catch {
      return "/poder-publico";
    }
  });
  useEffect(() => {
    let alive = true;
    let call = confirmations.get(token);
    if (!call) {
      call = confirmEmail(token);
      confirmations.set(token, call);
    }
    void call.then((r) => {
      if (alive) setResult(r);
    });
    return () => {
      alive = false;
    };
  }, [token]);

  if (!result)
    return (
      <p role="status" className="text-[17px]">
        Confirmando o seu e-mail…
      </p>
    );
  return (
    <Outcome
      result={result}
      ok={{
        title: "E-mail confirmado",
        text: "Sua conta grátis está ativa. Entre para ver os dados do seu município.",
      }}
    >
      <Link href={`/login?next=${destino}`} className="ds-btn ds-btn-primary mt-1">
        {destino === "/assinar" ? "Entrar e assinar o Gestor Público" : "Entrar"}
      </Link>
    </Outcome>
  );
}

/**
 * Descadastro pede um clique: leitores de e-mail costumam abrir os links
 * sozinhos, e isso não pode cancelar a inscrição de ninguém.
 */
export function Unsubscribe({ token }: { token: string }) {
  const [result, setResult] = useState<Result>();
  const [sending, setSending] = useState(false);

  if (result)
    return (
      <Outcome
        result={result}
        ok={{
          title: "Pronto, você saiu da lista",
          text: "Não vamos mais enviar newsletter nem alertas para este e-mail. Sua conta continua ativa.",
        }}
      />
    );
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">
        Parar de receber e-mails do Atlas?
      </h1>
      <p className="text-[17px] text-ink-2">
        Você deixa de receber a newsletter e os alertas. A conta continua ativa.
      </p>
      <button
        type="button"
        disabled={sending}
        className="ds-btn ds-btn-primary mt-1"
        onClick={async () => {
          setSending(true);
          setResult(await unsubscribe(token));
        }}
      >
        {sending ? "Descadastrando…" : "Sim, parar de receber"}
      </button>
    </div>
  );
}

/**
 * Sem token: pede o link por e-mail. Com o token do link: cria a senha nova.
 * Uma tela só, para o "Esqueci minha senha" do login e o link do e-mail.
 */
export function ResetPassword({ token }: { token: string }) {
  const [result, setResult] = useState<Result>();
  const [sending, setSending] = useState(false);
  const [visible, setVisible] = useState(false);
  const [senha, setSenha] = useState("");
  const comLink = token !== "";

  if (result?.ok)
    return (
      <Outcome
        result={result}
        ok={
          comLink
            ? {
                title: "Senha trocada",
                text: "Entre com a senha nova. Por segurança, saímos da sua conta nos outros aparelhos.",
              }
            : {
                title: "Confira o seu e-mail",
                text: "Se houver uma conta com esse e-mail, enviamos um link para criar uma senha nova. Ele vale por 1 hora. Veja também a caixa de spam.",
              }
        }
      >
        {comLink && (
          <Link href="/login" className="ds-btn ds-btn-primary mt-1">
            Entrar
          </Link>
        )}
      </Outcome>
    );

  return (
    <form
      // POST: se enviar antes do JS carregar, a senha não vai para o endereço.
      method="post"
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        const valor = String(dados.get("valor") ?? "");
        if (comLink && valor !== dados.get("confirmar")) {
          setResult({ ok: false, message: "As senhas não são iguais.", field: "senha" });
          return;
        }
        setSending(true);
        setResult(
          comLink
            ? await resetPassword(token, valor)
            : await requestPasswordReset(valor),
        );
        setSending(false);
      }}
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">
          {comLink ? "Crie uma senha nova" : "Esqueceu a senha?"}
        </h1>
        <p className="text-[17px] text-ink-2">
          {comLink
            ? "Depois de trocar, você entra com a senha nova."
            : "Informe o e-mail da sua conta. Vamos mandar um link para você criar uma senha nova."}
        </p>
      </div>
      {result && !result.ok && (
        <div
          role="alert"
          className="flex flex-col items-start gap-1 rounded-xl border border-[#f3c9c5] bg-[#fde8e7] px-4 py-3.5 text-[15px] text-[#7a1a12]"
        >
          <span>{result.message}</span>
          {/* Só o link vencido pede um link novo; senha fraca ou diferente, não. */}
          {comLink && !result.field && (
            <Link href="/redefinir-senha" className="font-semibold underline underline-offset-4">
              Pedir um novo link
            </Link>
          )}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="redefinir-valor" className={authLabel}>
          {comLink ? "Senha nova" : "E-mail"}
        </label>
        <div className="relative">
          <input
            id="redefinir-valor"
            name="valor"
            required
            className={`${authField} ${authFieldBorder} ${comLink ? "pr-14" : ""}`}
            aria-invalid={!!result && !result.ok}
            {...(comLink
              ? {
                  type: visible ? "text" : "password",
                  autoComplete: "new-password",
                  maxLength: 128,
                  value: senha,
                  onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                    setSenha(e.target.value),
                  "aria-describedby": "redefinir-ajuda",
                }
              : {
                  type: "email",
                  autoComplete: "email",
                  inputMode: "email" as const,
                  maxLength: 254,
                  placeholder: "voce@empresa.com.br",
                })}
          />
          {comLink && (
            <button
              type="button"
              aria-label={visible ? "Esconder senha" : "Mostrar senha"}
              aria-pressed={visible}
              onClick={() => setVisible((v) => !v)}
              className="absolute top-[5px] right-[5px] inline-flex size-11 items-center justify-center rounded-lg text-ink-3 hover:bg-[#eef4fb]"
            >
              {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
            </button>
          )}
        </div>
        {comLink && <RequisitosSenha id="redefinir-ajuda" senha={senha} />}
      </div>
      {comLink && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="redefinir-confirmar" className={authLabel}>
            Confirme a senha nova
          </label>
          <input
            id="redefinir-confirmar"
            name="confirmar"
            required
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            maxLength={128}
            className={`${authField} ${authFieldBorder}`}
          />
        </div>
      )}
      <button type="submit" disabled={sending} className={authButton}>
        {comLink
          ? sending
            ? "Trocando…"
            : "Trocar a senha"
          : sending
            ? "Enviando…"
            : "Enviar o link"}
      </button>
      <Link
        href="/login"
        className="self-center text-base font-semibold underline-offset-4 hover:underline"
      >
        Voltar para o login
      </Link>
    </form>
  );
}
