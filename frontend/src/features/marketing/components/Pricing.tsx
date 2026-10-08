import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { PLANS, currency } from "@/shared/config/product";

export function Pricing() {
  return (
    <section id="planos" className="section-block section-tint">
      <div className="wrap">
        <div className="section-heading">
          <div>
            <p className="eyebrow">SEU PRÓXIMO PASSO, COM CLAREZA</p>
            <h2>
              Um plano para cada
              <br />
              perspectiva.
            </h2>
          </div>
          <p>
            Escolha o acesso que acompanha seus objetivos.
            <br />
            Gestão pública e empresas, conectadas pelo Atlas.
          </p>
        </div>
        <div className="atlas-pricing-grid">
          {PLANS.map((plan) => (
            <article className="atlas-plan" key={plan.role}>
              <p className="editorial-label">
                ATLAS / {plan.role === "gestor" ? "01" : "02"}
              </p>
              <h3>{plan.label}</h3>
              <p className="atlas-plan-description">{plan.description}</p>
              <div className="atlas-plan-price">
                <strong>{currency(plan.monthlyPrice)}</strong>
                <span>/ mês</span>
              </div>
              <ul>
                {plan.benefits.map((benefit) => (
                  <li key={benefit}>
                    <Check size={17} aria-hidden="true" />
                    {benefit}
                  </li>
                ))}
              </ul>
              <Link
                className="btn-primary"
                href={`/cadastro?perfil=${plan.role}`}
              >
                Cadastrar{" "}
                {plan.role === "gestor" ? "Gestor Público" : "Empresa"}
                <ArrowUpRight size={17} />
              </Link>
            </article>
          ))}
        </div>
        <p className="mt-6 text-xs leading-6 text-slate-500">
          A plataforma está em validação. Os cadastros e pagamentos disponíveis
          nesta fase são demonstrativos, sem cobrança.
        </p>
      </div>
    </section>
  );
}
