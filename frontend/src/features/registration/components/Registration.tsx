"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/shared/components/Brand";
import { env } from "@/shared/config/env";
import { CompanyRegistrationForm } from "./CompanyRegistrationForm";
import { GestorRegistrationForm } from "./GestorRegistrationForm";
export function Registration({
  initialRole = "gestor",
}: {
  initialRole?: "gestor" | "empresa";
}) {
  const [role, setRole] = useState(initialRole);
  const enabled = env.USE_MOCK_AUTH && env.USE_MOCK_REGISTRATION;
  return (
    <main className={`signup-shell ${role === "empresa" ? "is-company" : ""}`}>
      <aside className="signup-intro">
        <Brand dark />
        <div className="signup-intro-content">
          <p className="eyebrow">DADOS, EMPRESAS E DECISÕES CONECTADAS</p>
          <div className="signup-copy-stack">
            <div
              className={`signup-copy ${role === "gestor" ? "active" : ""}`}
              aria-hidden={role !== "gestor"}
            >
              <h2>
                Transforme dados públicos em <em>decisões melhores.</em>
              </h2>
              <p>
                Uma visão mais clara das contratações públicas para orientar as
                decisões do seu território.
              </p>
            </div>
            <div
              className={`signup-copy ${role === "empresa" ? "active" : ""}`}
              aria-hidden={role !== "empresa"}
            >
              <h2>
                Seu negócio.
                <br />
                Um novo <em>horizonte.</em>
              </h2>
              <p>
                Organize o perfil da sua empresa e encontre as licitações certas
                para o seu negócio.
              </p>
            </div>
          </div>
          <div
            className="signup-selector"
            role="group"
            aria-label="Tipo de cadastro"
          >
            {(["gestor", "empresa"] as const).map((profile) => (
              <button
                key={profile}
                type="button"
                aria-pressed={role === profile}
                onClick={() => setRole(profile)}
              >
                {profile === "gestor" ? "Gestor Público" : "Empresa"}
              </button>
            ))}
          </div>
          <p className="signup-switch-hint">
            Escolha o perfil que representa você.
          </p>
          <div className="signup-brand-grid" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
        <footer className="signup-intro-footer">
          <span>ATLAS / INTELIGÊNCIA TERRITORIAL</span>
          <span>DO DADO À DECISÃO</span>
        </footer>
      </aside>
      {(["gestor", "empresa"] as const).map((profile) => (
        <section
          key={profile}
          className={`signup-form-panel signup-form-${profile} ${role === profile ? "active" : ""}`}
          inert={role !== profile}
          aria-hidden={role !== profile}
          aria-label={`Cadastro de ${profile === "gestor" ? "Gestor Público" : "Empresa"}`}
        >
          <nav
            className="signup-form-nav"
            aria-label={`Navegação do cadastro ${profile}`}
          >
            <Link href="/">
              <ArrowLeft size={16} aria-hidden />
              Início
            </Link>
            <span>
              CADASTRO / {profile === "gestor" ? "GESTOR PÚBLICO" : "EMPRESA"}
            </span>
          </nav>
          <div className="signup-form-body">
            {!enabled && (
              <p className="mb-6 rounded-xl bg-[#fef3c7] px-4 py-3 text-[15px] text-[#6b4e00]">
                O cadastro estará disponível quando a integração for concluída.{" "}
                <Link href="/login" className="font-bold underline">
                  Entrar com uma conta existente
                </Link>
              </p>
            )}
            <fieldset disabled={!enabled} className="min-w-0">
              {profile === "gestor" ? (
                <GestorRegistrationForm />
              ) : (
                <CompanyRegistrationForm />
              )}
            </fieldset>
          </div>
        </section>
      ))}
    </main>
  );
}
