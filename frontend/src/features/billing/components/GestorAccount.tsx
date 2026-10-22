"use client";
import { useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { env } from "@/shared/config/env";
import { PLAN as PLAN_EMPRESA, PLANS, currency } from "@/shared/config/product";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import type { SessionUser } from "@/shared/types/auth";

// Conta do Gestor Público (modelo v2). O backend ainda não tem rotas de
// perfil e assinatura: no ambiente de teste tudo fica só nesta página.

type Plan = { name: string; monthlyPrice: number; benefits: readonly string[] };
const GESTOR_PLAN: Plan = (() => {
  const p = PLANS.find((x) => x.role === "gestor")!;
  return { name: p.label, monthlyPrice: p.monthlyPrice, benefits: p.benefits };
})();
const EMPRESA_PLAN: Plan = { name: PLAN_EMPRESA.name, monthlyPrice: PLAN_EMPRESA.monthlyPrice, benefits: PLAN_EMPRESA.benefits };

const input =
  "min-h-12 w-full rounded-[10px] border border-[#a9b8c6] bg-white px-3.5 text-base text-ink outline-none focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-brand/40";

function Card({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-5 md:p-7"
    >
      <div>
        <h2 id={id} className="text-xl font-bold">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-[15px] text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (id: string, describedBy?: string) => ReactNode;
}) {
  const id = useId();
  const describedBy = error ? `${id}-e` : hint ? `${id}-h` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
      </label>
      {children(id, describedBy)}
      {hint && !error && (
        <p id={`${id}-h`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-e`} className="text-sm font-semibold text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}

function Header({ title, description }: { title: string; description: string }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
        {title}
      </h1>
      <p className="max-w-[760px] text-[17px] text-[#22394a]">{description}</p>
    </header>
  );
}

const demoNote = (
  <p className="rounded-xl bg-tint px-4 py-3 text-[15px]">
    Ambiente de teste: as alterações valem só enquanto esta página estiver
    aberta. Nada é enviado.
  </p>
);

// ------------------------------------------------------------------ perfil

function Profile({ user }: { user: SessionUser }) {
  const [name, setName] = useState(user.nome.replace(/\s*·.*$/, ""));
  const [email, setEmail] = useState(user.email);
  const [agency, setAgency] = useState("Prefeitura Municipal");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [digest, setDigest] = useState(true);

  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-col gap-6">
      <Header
        title="Perfil e preferências"
        description="Seus dados de acesso e o órgão em que você trabalha."
      />
      {demoNote}

      <Card id="t-conta" title="Dados da conta">
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            const next: Record<string, string> = {};
            if (name.trim().length < 3) next.name = "Informe seu nome completo.";
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
              next.email = "Informe um e-mail válido, como nome@prefeitura.ce.gov.br.";
            if (agency.trim().length < 3) next.agency = "Informe o órgão ou instituição.";
            setErrors(next);
            if (!Object.keys(next).length) toast.success("Dados da conta salvos.");
          }}
        >
          <Field label="Nome completo" error={errors.name}>
            {(id, d) => (
              <input id={id} aria-describedby={d} aria-invalid={!!errors.name} className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            )}
          </Field>
          <Field label="E-mail institucional" error={errors.email}>
            {(id, d) => (
              <input id={id} type="email" aria-describedby={d} aria-invalid={!!errors.email} className={input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            )}
          </Field>
          <Field label="Órgão ou instituição" error={errors.agency}>
            {(id, d) => (
              <input id={id} aria-describedby={d} aria-invalid={!!errors.agency} className={input} value={agency} onChange={(e) => setAgency(e.target.value)} autoComplete="organization" />
            )}
          </Field>
          <div>
            <button type="submit" className="ds-btn ds-btn-primary">
              Salvar alterações
            </button>
          </div>
        </form>
      </Card>

      <Card id="t-senha" title="Senha">
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            const next: Record<string, string> = {};
            if (!pw.current) next.current = "Informe a senha atual.";
            if (pw.next.length < 8) next.next = "A nova senha precisa ter pelo menos 8 caracteres.";
            if (pw.confirm !== pw.next) next.confirm = "As duas senhas não são iguais.";
            setPwErrors(next);
            if (!Object.keys(next).length) {
              setPw({ current: "", next: "", confirm: "" });
              toast.success("Senha alterada.");
            }
          }}
        >
          <Field label="Senha atual" error={pwErrors.current}>
            {(id, d) => (
              <input id={id} type="password" aria-describedby={d} aria-invalid={!!pwErrors.current} className={input} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
            )}
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Nova senha" hint="Pelo menos 8 caracteres." error={pwErrors.next}>
              {(id, d) => (
                <input id={id} type="password" aria-describedby={d} aria-invalid={!!pwErrors.next} className={input} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
              )}
            </Field>
            <Field label="Confirmar nova senha" error={pwErrors.confirm}>
              {(id, d) => (
                <input id={id} type="password" aria-describedby={d} aria-invalid={!!pwErrors.confirm} className={input} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" />
              )}
            </Field>
          </div>
          <div>
            <button type="submit" className="ds-btn ds-btn-outline">
              Alterar senha
            </button>
          </div>
        </form>
      </Card>

      <Card id="t-pref" title="Preferências">
        <label className="flex cursor-pointer items-start justify-between gap-4">
          <span>
            <span className="block text-[15px] font-semibold">
              Resumo de novidades por e-mail
            </span>
            <span className="mt-0.5 block text-[15px] text-muted-foreground">
              Receba as novidades do Atlas em {email}.
            </span>
          </span>
          <span className="relative mt-1 inline-flex shrink-0">
            <input
              type="checkbox"
              role="switch"
              checked={digest}
              onChange={(e) => {
                setDigest(e.target.checked);
                toast.success(
                  e.target.checked
                    ? "Você vai receber o resumo por e-mail."
                    : "Você não vai mais receber o resumo.",
                );
              }}
              className="peer sr-only"
            />
            <span className="h-8 w-14 rounded-full bg-[#c9d5e0] transition-colors peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2" />
            <span className="absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform peer-checked:translate-x-6" />
          </span>
        </label>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {digest ? "Ativado" : "Desativado"}
        </p>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------- assinatura

const fmt = (d: Date) => d.toLocaleDateString("pt-BR");
function addMonths(d: Date, n: number) {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
}

function Subscription({
  plan: PLAN,
  showDemoNote = true,
}: {
  plan: Plan;
  /** A Empresa já tem a faixa de ambiente de teste no topo da página. */
  showDemoNote?: boolean;
}) {
  const [today] = useState(() => new Date());
  const day = 20;
  const next = new Date(today.getFullYear(), today.getMonth() + (today.getDate() >= day ? 1 : 0), day);
  const since = addMonths(next, -3);
  const paidUntil = new Date(next.getTime() - 86_400_000);
  const payments = [1, 2, 3].map((i) => addMonths(next, -i));
  const [confirming, setConfirming] = useState(false);
  const [canceled, setCanceled] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
      <Header
        title="Assinatura"
        description={
          canceled
            ? `Sua assinatura foi cancelada. Você mantém o acesso até ${fmt(paidUntil)}.`
            : `Sua assinatura está ativa. A próxima cobrança é em ${fmt(next)}.`
        }
      />
      {showDemoNote && demoNote}

      <section
        aria-labelledby="t-plano"
        className="grid gap-6 rounded-2xl border border-line bg-white p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-7"
      >
        <div className="flex flex-col gap-4">
          <span
            className={`self-start rounded-full px-3 py-1 text-sm font-bold ${canceled ? "bg-[#fff4e5] text-[#7a4b00]" : "bg-[#e7f6ee] text-[#106b3a]"}`}
          >
            {canceled ? "Cancelada" : "Ativa"}
          </span>
          <div>
            <h2 id="t-plano" className="text-xl font-bold">
              {PLAN.name}
            </h2>
            <p className="mt-1 text-[34px] leading-tight font-extrabold tracking-[-0.02em] tabular-nums">
              {currency(PLAN.monthlyPrice)}
              <span className="ml-2 text-base font-normal text-muted-foreground">
                por mês
              </span>
            </p>
          </div>
          <dl className="grid gap-3 border-t border-line pt-4 text-[15px] sm:grid-cols-3 md:grid-cols-1 lg:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">{canceled ? "Acesso até" : "Próxima cobrança"}</dt>
              <dd className="font-bold">{fmt(canceled ? paidUntil : next)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Forma de pagamento</dt>
              <dd className="font-bold">Pix</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Assinante desde</dt>
              <dd className="font-bold">{fmt(since)}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-col gap-3 rounded-xl bg-[#f6f9fb] p-5">
          <h3 className="text-[17px] font-bold">Incluído no seu plano</h3>
          <ul className="flex flex-col gap-2.5">
            {PLAN.benefits.map((b) => (
              <li key={b} className="flex gap-2.5 text-[15px]">
                <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-[#0c9aa3]" />
                {b}
              </li>
            ))}
          </ul>
          {!canceled && (
            <button
              type="button"
              className="ds-btn ds-btn-outline mt-auto self-start bg-white"
              onClick={() => toast.info("No ambiente de teste a forma de pagamento não muda.")}
            >
              Alterar forma de pagamento
            </button>
          )}
        </div>
      </section>

      <Card id="t-pag" title="Pagamentos">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-[15px]">
            <thead>
              <tr className="border-b border-line text-sm text-muted-foreground">
                <th scope="col" className="py-3 pr-4 font-semibold">Data</th>
                <th scope="col" className="py-3 pr-4 font-semibold">Descrição</th>
                <th scope="col" className="py-3 pr-4 text-right font-semibold">Valor</th>
                <th scope="col" className="py-3 pr-4 font-semibold">Situação</th>
                <th scope="col" className="py-3 font-semibold"><span className="sr-only">Recibo</span></th>
              </tr>
            </thead>
            <tbody>
              {payments.map((d) => (
                <tr key={d.toISOString()} className="border-b border-[#eef2f6] last:border-0">
                  <td className="py-3.5 pr-4 tabular-nums">{fmt(d)}</td>
                  <td className="py-3.5 pr-4">{PLAN.name} · mensal</td>
                  <td className="py-3.5 pr-4 text-right tabular-nums">{currency(PLAN.monthlyPrice)}</td>
                  <td className="py-3.5 pr-4">
                    <span className="rounded-full bg-[#e7f6ee] px-2.5 py-0.5 text-sm font-semibold text-[#106b3a]">Pago</span>
                  </td>
                  <td className="py-3.5 text-right">
                    <button
                      type="button"
                      className="min-h-11 px-2 font-semibold underline underline-offset-4"
                      onClick={() => toast.info("No ambiente de teste não há recibo para baixar.")}
                    >
                      Recibo<span className="sr-only"> de {fmt(d)}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {!canceled && (
        <Card
          id="t-cancelar"
          title="Cancelar assinatura"
          description={`Você mantém o acesso até o fim do período já pago (${fmt(paidUntil)}).`}
        >
          {confirming ? (
            <div role="alert" className="flex flex-col gap-4 rounded-xl border border-[#f2c4bf] bg-[#fdf3f2] p-5">
              <p className="text-[15px]">
                Tem certeza? Depois de {fmt(paidUntil)} você perde o acesso ao
                plano {PLAN.name}.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="ds-btn border-[#b42318] bg-[#b42318] text-white hover:bg-[#912018]"
                  onClick={() => {
                    setCanceled(true);
                    setConfirming(false);
                    toast.success("Assinatura cancelada.");
                  }}
                >
                  Sim, cancelar
                </button>
                <button type="button" className="ds-btn ds-btn-outline" onClick={() => setConfirming(false)}>
                  Manter assinatura
                </button>
              </div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                className="ds-btn ds-btn-outline border-[#b42318] text-[#b42318]"
                onClick={() => setConfirming(true)}
              >
                Cancelar assinatura
              </button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export function GestorProfile({ user }: { user: SessionUser }) {
  if (!env.USE_MOCK_AUTH) return <UnavailableFeature title="Perfil e preferências" />;
  return <Profile user={user} />;
}

export function GestorSubscription() {
  if (!env.USE_MOCK_AUTH) return <UnavailableFeature title="Assinatura" />;
  return <Subscription plan={GESTOR_PLAN} />;
}

export function EmpresaSubscription() {
  if (!env.USE_MOCK_AUTH) return <UnavailableFeature title="Assinatura" />;
  return <Subscription plan={EMPRESA_PLAN} showDemoNote={false} />;
}

// Peças de formulário reaproveitadas no perfil da Empresa.
export { Card as AccountCard, Field as AccountField, Header as AccountHeader, demoNote as accountDemoNote, input as accountInput };
