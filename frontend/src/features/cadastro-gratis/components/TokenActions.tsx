"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { confirmEmail, unsubscribe, type Result } from "../api";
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
      <CheckCircle2 size={32} aria-hidden className="text-[#17603f]" />
      <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">{ok.title}</h1>
      <p className="text-[17px] text-[#22394a]">{ok.text}</p>
      {children}
    </div>
  ) : (
    <div role="alert" className="flex flex-col items-start gap-3">
      <TriangleAlert size={32} aria-hidden className="text-[#a86a00]" />
      <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Não deu certo</h1>
      <p className="text-[17px] text-[#22394a]">{result.message}</p>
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
      <p className="text-[17px] text-[#22394a]">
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
