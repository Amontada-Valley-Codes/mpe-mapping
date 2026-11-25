"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Landmark,
  MapPin,
  type LucideIcon,
} from "lucide-react";
import { Brand } from "@/shared/components/Brand";
import { env } from "@/shared/config/env";
import { currency } from "@/shared/config/product";
import { authButton } from "@/shared/ui/auth-form";
import { usePrices } from "@/features/planos/hooks";
import { valorDoCiclo } from "@/features/assinatura/periodo";
import { FreeSignup } from "@/features/cadastro-gratis/components/FreeSignup";
import { CadastroEmpresa } from "./CadastroEmpresa";
import { CompanyRegistrationForm } from "./CompanyRegistrationForm";

export type SignupChoice = "gratis" | "gestor" | "empresa";

const CHOICES: {
  k: SignupChoice;
  label: string;
  /** Para quem é: ajuda a escolher sem ler a lista toda. */
  para: string;
  cta: string;
  items: string[];
  /** Requisito, não benefício (fica fora da lista). */
  nota?: string;
  icon: LucideIcon;
}[] = [
  {
    k: "gratis",
    label: "Acompanhar meu município",
    para: "Para cidadãos, conselhos e imprensa",
    cta: "Continuar com a conta grátis",
    items: [
      "Quanto a prefeitura pagou",
      "Quanto foi para micro e pequenas",
      "Em que a prefeitura gasta",
    ],
    icon: MapPin,
  },
  {
    k: "gestor",
    label: "Sou gestor público",
    para: "Para prefeituras e câmaras",
    cta: "Continuar como gestor",
    items: [
      "Todos os municípios",
      "Comparar cidades e ver a evolução",
      "Baixar em PDF e CSV",
    ],
    icon: Landmark,
  },
  {
    k: "empresa",
    label: "Tenho uma empresa",
    para: "Para micro e pequenas empresas",
    cta: "Continuar como empresa",
    items: [
      "Veja as licitações abertas",
      "Acompanhe as que interessam",
      "Resumo das licitações novas por e-mail",
    ],
    nota: "Precisa do CNPJ e do cartão CNPJ da empresa.",
    icon: Briefcase,
  },
];

/** Primeiro passo de /cadastro: a pessoa escolhe o tipo de conta e segue. */
function ChoiceScreen({
  role,
  onChange,
  onContinue,
}: {
  role: SignupChoice;
  onChange: (role: SignupChoice) => void;
  onContinue: () => void;
}) {
  const prices = usePrices();
  const price: Record<SignupChoice, string | null> = {
    gratis: null,
    gestor: currency(prices.gestor),
    empresa: currency(prices.empresa),
  };
  // Linha embaixo do preço: o anual nos pagos; na grátis, ocupa o mesmo espaço.
  const abaixoDoPreco: Record<SignupChoice, string> = {
    gratis: "Sem cartão de crédito",
    gestor: `ou ${currency(valorDoCiclo(prices.gestor, "ANUAL"))}/ano, 2 meses grátis`,
    empresa: `ou ${currency(valorDoCiclo(prices.empresa, "ANUAL"))}/ano, 2 meses grátis`,
  };
  const chosen = CHOICES.find((c) => c.k === role)!;

  return (
    <main className="flex min-h-svh flex-col bg-canvas px-[clamp(16px,3vw,40px)] py-4 text-ink">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold hover:text-info"
        >
          <ArrowLeft size={16} aria-hidden />
          Início
        </Link>
        <Brand className="h-7" />
      </div>

      <div className="m-auto w-full max-w-[960px] py-8">
        <div className="text-center">
          <h1 className="text-[34px] leading-tight font-extrabold tracking-[-0.02em] sm:text-4xl">
            Como você vai usar o Atlas?
          </h1>
          <p className="mt-2 text-[17px] text-ink-2">
            Escolha uma opção para criar a sua conta. A conta grátis vira Gestor
            Público quando você quiser.
          </p>
        </div>

        <fieldset className="mt-8 grid gap-4 md:grid-cols-3">
          <legend className="sr-only">Tipo de conta</legend>
          {CHOICES.map((c) => {
            const on = role === c.k;
            const Icon = c.icon;
            return (
              <label
                key={c.k}
                // Atalho de mouse: dois cliques escolhem e já seguem (o botão continua valendo).
                onDoubleClick={() => {
                  onChange(c.k);
                  onContinue();
                }}
                // Borda sempre da mesma espessura: o anel marca a escolha sem o cartão "pular".
                className={`flex cursor-pointer flex-col select-none rounded-2xl border-[1.5px] bg-white p-6 transition-[border-color,box-shadow] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#91b9e7] ${on ? "border-ink ring-1 ring-ink" : "border-line hover:border-line-mid"}`}
              >
                <input
                  type="radio"
                  name="perfil"
                  value={c.k}
                  checked={on}
                  onChange={() => onChange(c.k)}
                  className="sr-only"
                />
                <span className="flex items-start justify-between">
                  <span
                    aria-hidden
                    className={`inline-flex size-11 items-center justify-center rounded-xl transition-colors ${on ? "bg-ink text-white" : "bg-canvas text-ink"}`}
                  >
                    <Icon size={22} />
                  </span>
                  <span
                    aria-hidden
                    className={`inline-flex size-6 items-center justify-center rounded-full border-[1.5px] transition-colors ${on ? "border-ink bg-ink text-white" : "border-line-mid"}`}
                  >
                    {on && <Check size={15} strokeWidth={3} />}
                  </span>
                </span>
                <span className="mt-4 text-[19px] leading-snug font-extrabold">
                  {c.label}
                </span>
                <span className="text-[15px] text-ink-3">{c.para}</span>
                <span className="mt-3 flex items-baseline gap-1">
                  {price[c.k] ? (
                    <>
                      <span className="text-[26px] font-extrabold tracking-[-0.02em]">
                        {price[c.k]}
                      </span>
                      <span className="text-[15px] text-ink-3">/mês</span>
                    </>
                  ) : (
                    <span className="text-[26px] font-extrabold tracking-[-0.02em] text-success">
                      Grátis
                    </span>
                  )}
                </span>
                <span className="text-sm text-ink-3">{abaixoDoPreco[c.k]}</span>
                <span className="mt-4 flex flex-col gap-2 border-t border-line-soft pt-4">
                  {c.items.map((item) => (
                    <span
                      key={item}
                      className="flex gap-2 text-[15px] text-ink-2"
                    >
                      <Check
                        size={18}
                        aria-hidden
                        className="mt-0.5 shrink-0 text-success"
                      />
                      {item}
                    </span>
                  ))}
                </span>
                {c.nota && (
                  <span className="mt-auto pt-4 text-sm text-ink-3">
                    {c.nota}
                  </span>
                )}
              </label>
            );
          })}
        </fieldset>

        {/* No celular os cartões empilham: o botão fica preso embaixo da tela. */}
        <div className="sticky bottom-0 mx-auto mt-8 flex w-full max-w-[440px] flex-col gap-4 bg-canvas py-3 md:static md:py-0">
          <button type="button" onClick={onContinue} className={authButton}>
            {chosen.cta}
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
        </div>
      </div>
    </main>
  );
}

const COPY: Record<SignupChoice, { title: React.ReactNode; text: string }> = {
  gratis: {
    title: (
      <>
        Acompanhe as compras do seu município, <em>de graça.</em>
      </>
    ),
    text: "Crie uma conta em menos de 1 minuto, sem documentos.",
  },
  gestor: {
    title: (
      <>
        Todos os municípios <em>num painel só.</em>
      </>
    ),
    text: "Compare cidades, veja a evolução e exporte os dados. Assinatura mensal.",
  },
  empresa: {
    title: (
      <>
        Encontre licitações para a <em>sua empresa.</em>
      </>
    ),
    text: "Cadastro com CNPJ. Depois você escolhe o plano Empresa.",
  },
};

/**
 * Cadastro único. Em /cadastro, a pessoa escolhe primeiro o tipo de conta;
 * quem chega por um link que já diz o plano vai direto ao formulário.
 * Conta grátis e Gestor usam o mesmo formulário (o Gestor assina depois);
 * Empresa tem o próprio formulário, no mesmo lado. Trocar de opção não apaga o que já foi digitado.
 */
export function Registration({
  initialRole = "gratis",
  chooseFirst = false,
}: {
  initialRole?: SignupChoice;
  /** Mostra a tela de escolha antes do formulário. */
  chooseFirst?: boolean;
}) {
  const [role, setRole] = useState(initialRole);
  const [choosing, setChoosing] = useState(chooseFirst);
  // Depois que a conta da empresa existe, trocar o tipo de conta não faz sentido.
  const [contaCriada, setContaCriada] = useState(false);
  const company = role === "empresa";
  const enabled = env.USE_MOCK_AUTH && env.USE_MOCK_REGISTRATION;
  const panels = [
    { k: "conta", active: !company, label: "Criar conta grátis" },
    { k: "empresa", active: company, label: "Cadastrar empresa" },
  ] as const;
  const chosen = CHOICES.find((c) => c.k === role)!;
  const prices = usePrices();

  return (
    <>
      {choosing && (
        <ChoiceScreen
          role={role}
          onChange={setRole}
          onContinue={() => {
            setChoosing(false);
            window.scrollTo(0, 0);
            // O botão some da tela: o foco do teclado vai para o primeiro campo do formulário.
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLElement>(".signup-form-panel.active input")
                ?.focus(),
            );
          }}
        />
      )}
      {/* Fica montado (só escondido) para não perder o que já foi digitado. */}
      <main
        hidden={choosing}
        className={`signup-shell ${company ? "is-company" : ""}`}
      >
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
            className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,30,45,0.25)_0%,rgba(0,30,45,0.92)_72%)]"
          />
          {/* Acima do degradê, senão a camada escura engole o clique no logo. */}
          <div className="relative z-[1]">
            <Brand dark className="h-8" />
          </div>
          <div className="signup-intro-content relative">
            <div className="signup-copy-stack">
              {CHOICES.map((c) => (
                <div
                  key={c.k}
                  className={`signup-copy ${role === c.k ? "active" : ""}`}
                  aria-hidden={role !== c.k}
                >
                  <h2>{COPY[c.k].title}</h2>
                  <p>{COPY[c.k].text}</p>
                </div>
              ))}
            </div>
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
            {/* Sem "Início" aqui: "Trocar" volta à escolha (que tem a saída) e o logo leva ao início. */}
            <div className="signup-form-body">
              {/* O tipo de conta escolhido, na coluna do formulário, com o jeito de trocar. */}
              <div className="mb-6 flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
                <span
                  aria-hidden
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-ink text-white"
                >
                  <chosen.icon size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-snug font-bold">
                    {chosen.label}
                  </span>
                  <span className="block text-sm text-ink-3">
                    {chosen.k === "gratis"
                      ? "Grátis"
                      : `${currency(chosen.k === "gestor" ? prices.gestor : prices.empresa)}/mês`}
                  </span>
                </span>
                {!contaCriada && (
                  <button
                    type="button"
                    onClick={() => {
                      setChoosing(true);
                      requestAnimationFrame(() =>
                        document
                          .querySelector<HTMLElement>(
                            'input[name="perfil"]:checked',
                          )
                          ?.focus(),
                      );
                    }}
                    aria-label={`Trocar o tipo de conta (agora: ${chosen.label})`}
                    className="min-h-10 shrink-0 rounded-lg border-[1.5px] border-line-mid bg-white px-3.5 text-[15px] font-semibold text-ink hover:border-ink"
                  >
                    Trocar
                  </button>
                )}
              </div>
              {p.k === "conta" ? (
                <FreeSignup plano={role === "gestor" ? "gestor" : undefined} />
              ) : // Com backend, o cadastro real; no modo de exemplo, a demonstração.
              !env.USE_MOCK_AUTH ? (
                <CadastroEmpresa onEtapa={(e) => setContaCriada(e > 0)} />
              ) : (
                <>
                  {!enabled && (
                    <p className="mb-6 rounded-xl bg-warning-tint px-4 py-3 text-[15px] text-warning">
                      O cadastro de empresa estará disponível quando a
                      integração for concluída.{" "}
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
    </>
  );
}
