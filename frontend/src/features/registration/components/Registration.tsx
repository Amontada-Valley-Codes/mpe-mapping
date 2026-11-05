"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/shared/components/Brand";
import { env } from "@/shared/config/env";
import { FreeSignup } from "@/features/cadastro-gratis/components/FreeSignup";
import { CompanyRegistrationForm } from "./CompanyRegistrationForm";

export type SignupChoice = "gratis" | "gestor" | "empresa";

const CHOICES: { k: SignupChoice; label: string; note: string; free?: boolean }[] = [
  {
    k: "gratis",
    label: "Acompanhar o meu município",
    note: "Quanto a prefeitura compra, de quem, quanto fica na cidade e em quê.",
    free: true,
  },
  {
    k: "gestor",
    label: "Sou gestor público",
    note: "Começa grátis com o seu município. Depois, assina o Gestor Público para ver todos.",
  },
  {
    k: "empresa",
    label: "Tenho uma empresa",
    note: "Licitações para o seu negócio. Cadastro com CNPJ, plano Empresa.",
  },
];

/**
 * Cadastro único: a escolha fica na parte azul. Conta grátis e Gestor usam o
 * mesmo formulário (o Gestor assina depois); Empresa desliza para o outro lado.
 */
export function Registration({
  initialRole = "gratis",
}: {
  initialRole?: SignupChoice;
}) {
  const [role, setRole] = useState(initialRole);
  const company = role === "empresa";
  const enabled = env.USE_MOCK_AUTH && env.USE_MOCK_REGISTRATION;
  const panels = [
    { k: "conta", active: !company, label: "Criar conta grátis" },
    { k: "empresa", active: company, label: "Cadastrar empresa" },
  ] as const;

  return (
    <main className={`signup-shell ${company ? "is-company" : ""}`}>
      <aside className="signup-intro">
        {/* Mesma foto e degradê do login. */}
        <Image
          src="/images/atlas-generated/empreendedora-hero.png"
          alt=""
          fill
          sizes="50vw"
          className="object-cover object-[80%_center]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,30,45,0.55)_0%,rgba(0,30,45,0.94)_55%)]"
        />
        <Brand dark className="relative h-8" />
        <div className="signup-intro-content relative">
          <div className="signup-copy-stack">
            <div className={`signup-copy ${company ? "" : "active"}`} aria-hidden={company}>
              <h2>
                Acompanhe as compras do seu município, <em>de graça.</em>
              </h2>
              <p>Crie uma conta em menos de 1 minuto, sem documentos.</p>
            </div>
            <div className={`signup-copy ${company ? "active" : ""}`} aria-hidden={!company}>
              <h2>
                Encontre licitações para a <em>sua empresa.</em>
              </h2>
              <p>Cadastro com CNPJ. Depois você escolhe o plano Empresa.</p>
            </div>
          </div>
          <fieldset className="signup-choices">
            <legend>Como você quer usar o Atlas?</legend>
            {CHOICES.map((c) => (
              <label key={c.k} className="signup-choice">
                <input
                  type="radio"
                  name="perfil"
                  checked={role === c.k}
                  onChange={() => setRole(c.k)}
                />
                <span>
                  <b>{c.label}</b>
                  {c.free && <span className="signup-free">Grátis</span>}
                  <small>{c.note}</small>
                </span>
              </label>
            ))}
          </fieldset>
        </div>
      </aside>
      {panels.map((p) => (
        <section
          key={p.k}
          className={`signup-form-panel ${p.k === "empresa" ? "signup-form-empresa" : "signup-form-gestor"} ${p.active ? "active" : ""}`}
          inert={!p.active}
          aria-hidden={!p.active}
          aria-label={p.label}
        >
          <nav className="signup-form-nav" aria-label="Voltar ao início">
            <Link href="/">
              <ArrowLeft size={16} aria-hidden />
              Início
            </Link>
          </nav>
          <div className="signup-form-body">
            {p.k === "conta" ? (
              <FreeSignup plano={role === "gestor" ? "gestor" : undefined} />
            ) : (
              <>
                {!enabled && (
                  <p className="mb-6 rounded-xl bg-warning-tint px-4 py-3 text-[15px] text-warning">
                    O cadastro de empresa estará disponível quando a integração
                    for concluída.{" "}
                    <Link href="/login" className="font-bold underline">
                      Entrar com uma conta existente
                    </Link>
                  </p>
                )}
                <fieldset disabled={!enabled} className="min-w-0">
                  <CompanyRegistrationForm />
                </fieldset>
              </>
            )}
          </div>
        </section>
      ))}
    </main>
  );
}
