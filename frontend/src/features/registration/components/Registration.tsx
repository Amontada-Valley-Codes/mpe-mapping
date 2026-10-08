"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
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
          <p className="eyebrow">DOIS CAMINHOS. NOVAS POSSIBILIDADES.</p>
          <div className="signup-copy-stack">
            <div
              className={
                role === "gestor" ? "signup-copy active" : "signup-copy"
              }
              aria-hidden={role !== "gestor"}
            >
              <h1>
                Mais contexto.
                <br />
                Melhores
                <br /> <em>decisões públicas.</em>
              </h1>
              <p>
                Cadastre-se como Gestor Público para explorar indicadores,
                compreender seu território e acompanhar a participação das
                empresas nas contratações.
              </p>
            </div>
            <div
              className={
                role === "empresa" ? "signup-copy active" : "signup-copy"
              }
              aria-hidden={role !== "empresa"}
            >
              <h1>
                Seu negócio.
                <br />
                Um novo
                <br /> <em>horizonte.</em>
              </h1>
              <p>
                Cadastre sua Empresa para organizar seu perfil, descobrir
                oportunidades e acompanhar os próximos passos no mercado
                público.
              </p>
            </div>
          </div>
          <div
            className="signup-selector"
            role="group"
            aria-label="Tipo de cadastro"
          >
            <button
              type="button"
              aria-pressed={role === "gestor"}
              onClick={() => setRole("gestor")}
            >
              Gestor Público
            </button>
            <button
              type="button"
              aria-pressed={role === "empresa"}
              onClick={() => setRole("empresa")}
            >
              Empresa
            </button>
          </div>
          <p className="signup-switch-hint">
            Escolha o perfil que representa você.
          </p>
        </div>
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
              <ArrowLeft size={14} />
              Início
            </Link>
            <Link href={`/login?perfil=${profile}`}>Já tenho conta ↗</Link>
          </nav>
          <div className="signup-form-body">
            {!enabled && (
              <p className="mb-6 border-l-2 border-blue-400 bg-blue-50 p-4 text-sm">
                O cadastro estará disponível quando a integração for concluída.
                Você já pode entrar com uma conta existente.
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
