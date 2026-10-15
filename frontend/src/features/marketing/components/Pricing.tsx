import Link from "next/link";
import { Check } from "lucide-react";
import { PLANS, currency } from "@/shared/config/product";

export function Pricing() {
  return (
    <section id="planos" className="scroll-mt-20 bg-white py-16 lg:py-24">
      <div className="ds-wrap">
        <div className="max-w-[640px]">
          <h2 className="text-[clamp(28px,3vw,38px)] leading-[1.12] font-semibold">
            Planos
          </h2>
          <p className="mt-4 text-muted-foreground">
            Um plano para quem analisa as compras públicas e outro para quem
            quer vender para o governo.
          </p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {PLANS.map((plan) => (
            <article
              key={plan.role}
              className="flex flex-col rounded-2xl border border-line p-6 sm:p-8"
            >
              <span
                className={`ds-tag self-start ${plan.role === "gestor" ? "ds-tag-blue" : "ds-tag-amber"}`}
              >
                {plan.role === "gestor" ? "Para a gestão pública" : "Para empresas"}
              </span>
              <h3 className="mt-4 text-2xl font-semibold">{plan.label}</h3>
              <p className="mt-2 text-muted-foreground">{plan.description}</p>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="ds-display text-[40px] leading-none font-semibold tabular-nums">
                  {currency(plan.monthlyPrice)}
                </span>
                <span className="text-muted-foreground">por mês</span>
              </p>
              <ul className="mt-6 grid gap-2.5 text-[15px]">
                {plan.benefits.map((benefit) => (
                  <li key={benefit} className="flex gap-2.5">
                    <Check
                      size={18}
                      className="mt-0.5 shrink-0 text-teal"
                      aria-hidden
                    />
                    {benefit}
                  </li>
                ))}
              </ul>
              <Link
                className="ds-btn ds-btn-primary mt-8 self-start"
                href={`/cadastro?perfil=${plan.role}`}
              >
                {plan.role === "gestor"
                  ? "Criar conta de gestor"
                  : "Cadastrar empresa"}
              </Link>
            </article>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          A plataforma está em validação. Os cadastros e pagamentos desta fase
          são demonstrativos, sem cobrança.
        </p>
      </div>
    </section>
  );
}
