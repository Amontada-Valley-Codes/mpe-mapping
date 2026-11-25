"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { env } from "@/shared/config/env";
import { OptionSelect } from "@/shared/components/OptionSelect";
import {
  AccountCard as Card,
  AccountField as Field,
  AccountHeader as Header,
  EmpresaSubscription,
  accountInput as input,
} from "@/features/billing/components/GestorAccount";
import { PLAN, currency } from "@/shared/config/product";
import { useDemoStore, type Profile } from "../store";
import { AlertasCard, EtiquetasCard } from "./ContaPreferencias";
import { useQuery } from "@tanstack/react-query";
import { Panel } from "@/features/analytics/components/gestor/ui";
import { statusCadastroEmpresa } from "@/features/registration/cadastro-empresa";

const cnpjFormatado = (cnpj: string) =>
  cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

/** Dados da empresa como vieram da Receita no cadastro (rota /mpe/cadastro/status). */
function PerfilDaEmpresa() {
  const q = useQuery({
    queryKey: ["empresa-perfil"],
    queryFn: async () => {
      const r = await statusCadastroEmpresa();
      if (!r.ok) throw new Error(r.message);
      return r.data;
    },
    staleTime: 10 * 60_000,
  });
  const e = q.data?.empresa;
  const linhas: [string, string | null][] = e
    ? [
        ["Razão social", e.razaoSocial],
        ["Nome fantasia", e.nomeFantasia],
        ["CNPJ", cnpjFormatado(e.cnpj)],
        ["Situação na Receita", e.situacaoCadastral],
        ["Município", e.municipio ? `${e.municipio}${e.uf ? `/${e.uf}` : ""}` : null],
        ["Cadastro no Atlas", q.data?.statusCadastro === "APROVADO" ? "Aprovado (cartão CNPJ conferido)" : "Em andamento"],
      ]
    : [];
  return (
    <Panel
      id="t-perfil"
      title="Perfil da empresa"
      description="Dados da Receita Federal, conferidos no cadastro. Se algo mudou, atualize na Receita."
    >
      {q.isPending ? (
        <div role="status" aria-label="Carregando o perfil" className="h-32 animate-pulse rounded-xl bg-canvas" />
      ) : q.isError ? (
        <div role="alert" className="text-[15px]">
          <p className="font-semibold">Não foi possível carregar o perfil.</p>
          <button type="button" className="ds-btn ds-btn-outline mt-3" onClick={() => void q.refetch()}>
            Tentar novamente
          </button>
        </div>
      ) : (
        <dl className="grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-2">
          {linhas.map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt className="text-muted-foreground">{rotulo}</dt>
              <dd className="font-bold break-words">{valor || "—"}</dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  );
}

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const PORTES: { k: Profile["size"]; name: string; note: string }[] = [
  { k: "ME", name: "Microempresa (ME)", note: "Faturamento até R$ 360 mil por ano" },
  { k: "EPP", name: "Pequeno porte (EPP)", note: "Até R$ 4,8 milhões por ano" },
  { k: "Outros", name: "Demais empresas", note: "Acima de R$ 4,8 milhões" },
];
const MAX_CNAES = 10;

/** "6201501" ou "6201-5/01" → "6201-5/01"; null se não tiver 7 dígitos. */
export function formatCnae(value: string) {
  const d = value.replace(/\D/g, "");
  if (d.length !== 7) return null;
  return `${d.slice(0, 4)}-${d.slice(4, 5)}/${d.slice(5)}`;
}

function DemoProfile() {
  const profile = useDemoStore((s) => s.profile);
  const update = useDemoStore((s) => s.updateProfile);

  const [form, setForm] = useState(profile);
  const [cnaes, setCnaes] = useState(
    profile.cnaes?.length
      ? profile.cnaes
      : [{ cod: formatCnae(profile.cnae) ?? profile.cnae, desc: "" }],
  );
  const [novo, setNovo] = useState("");
  const [cnaeError, setCnaeError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const addCnae = () => {
    const cod = formatCnae(novo);
    if (!cod) return setCnaeError("O CNAE tem 7 números, como 6201-5/01.");
    if (cnaes.some((c) => c.cod === cod)) return setCnaeError("Esse CNAE já está na lista.");
    if (cnaes.length >= MAX_CNAES) return setCnaeError(`O limite é de ${MAX_CNAES} CNAEs.`);
    setCnaes([...cnaes, { cod, desc: "" }]);
    setNovo("");
    setCnaeError("");
  };

  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-col gap-6">
      <Header
        title="Perfil e preferências"
        description="Os CNAEs e o porte definem quais oportunidades aparecem como compatíveis para você."
      />

      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          const next: Record<string, string> = {};
          if (form.name.trim().length < 3) next.name = "Informe a razão social.";
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
            next.email = "Informe um e-mail válido, como contato@suaempresa.com.br.";
          if (form.city.trim().length < 2) next.city = "Informe o município.";
          setErrors(next);
          if (Object.keys(next).length) return;
          update({ ...form, cnae: cnaes[0].cod.replace(/\D/g, ""), cnaes });
          toast.success("Perfil salvo.");
        }}
      >
        <Card id="t-empresa" title="Dados da empresa">
          <Field label="Razão social" error={errors.name}>
            {(id, d) => (
              <input id={id} aria-describedby={d} aria-invalid={!!errors.name} className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="organization" />
            )}
          </Field>
          <div className="flex flex-col gap-1">
            <p className="text-[15px] font-semibold">CNPJ</p>
            <p className="text-base font-bold tabular-nums">{form.cnpj}</p>
            <p className="text-sm text-muted-foreground">
              O CNPJ vem do cadastro e não pode ser alterado.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="E-mail" error={errors.email}>
              {(id, d) => (
                <input id={id} type="email" aria-describedby={d} aria-invalid={!!errors.email} className={input} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
              )}
            </Field>
            <Field label="Telefone (opcional)">
              {(id) => (
                <input id={id} type="tel" className={input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" />
              )}
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_160px]">
            <Field label="Município" error={errors.city}>
              {(id, d) => (
                <input id={id} aria-describedby={d} aria-invalid={!!errors.city} className={input} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} autoComplete="address-level2" />
              )}
            </Field>
            <OptionSelect
              label="UF"
              value={form.state}
              onChange={(state) => setForm({ ...form, state })}
              options={UFS.map((u) => ({ value: u, label: u }))}
            />
          </div>
        </Card>

        <Card
          id="t-cnaes"
          title={`CNAEs da empresa (${cnaes.length} de ${MAX_CNAES})`}
          description="São estes códigos que definem as oportunidades compatíveis. Estão no cartão CNPJ."
        >
          <ul className="flex flex-col divide-y divide-line-soft">
            {cnaes.map((c, i) => (
              <li key={c.cod} className="flex items-center gap-3 py-3 first:pt-0">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold tabular-nums">
                    {c.cod}
                    {i === 0 && (
                      <span className="rounded-full bg-tint px-2.5 py-0.5 text-sm font-semibold text-info">
                        Principal
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {c.desc || "A descrição aparece depois de salvar."}
                  </p>
                </div>
                {i > 0 && (
                  <button
                    type="button"
                    aria-label={`Remover CNAE ${c.cod}`}
                    onClick={() => setCnaes(cnaes.filter((x) => x.cod !== c.cod))}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[15px] font-semibold text-danger hover:bg-danger-tint"
                  >
                    <X size={16} aria-hidden />
                    Remover
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="novo-cnae" className="text-[15px] font-semibold">
              Adicionar CNAE
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="novo-cnae"
                inputMode="numeric"
                placeholder="Ex.: 4751-2/01"
                aria-describedby={cnaeError ? "novo-cnae-e" : undefined}
                aria-invalid={!!cnaeError}
                disabled={cnaes.length >= MAX_CNAES}
                className={`${input} max-w-[220px]`}
                value={novo}
                onChange={(e) => setNovo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCnae();
                  }
                }}
              />
              <button
                type="button"
                className="ds-btn ds-btn-outline"
                disabled={cnaes.length >= MAX_CNAES}
                onClick={addCnae}
              >
                Adicionar
              </button>
            </div>
            {cnaeError && (
              <p id="novo-cnae-e" className="text-sm font-semibold text-danger">
                {cnaeError}
              </p>
            )}
          </div>
        </Card>

        <Card id="t-porte" title="Porte da empresa">
          <fieldset className="grid gap-3 sm:grid-cols-3">
            <legend className="sr-only">Porte da empresa</legend>
            {PORTES.map((p) => (
              <label
                key={p.k}
                className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-4 has-checked:border-2 has-checked:border-ink ${form.size === p.k ? "" : "border-line-mid"}`}
              >
                <span className="flex items-center gap-2 text-[15px] font-bold">
                  <input
                    type="radio"
                    name="porte"
                    value={p.k}
                    checked={form.size === p.k}
                    onChange={() => setForm({ ...form, size: p.k })}
                    className="size-4 accent-[#001e2d]"
                  />
                  {p.name}
                </span>
                <span className="pl-6 text-sm text-muted-foreground">{p.note}</span>
              </label>
            ))}
          </fieldset>
        </Card>

        <div>
          <button type="submit" className="ds-btn ds-btn-primary">
            Salvar alterações
          </button>
        </div>
      </form>

      <EtiquetasCard />
      <AlertasCard email={profile.email} />
    </div>
  );
}

export function EmpresaProfile() {
  // Fora do modo de exemplo, perfil, etiquetas e alertas vêm da API.
  if (!env.USE_MOCK_AUTH)
    return (
      <div className="flex flex-col gap-6">
        <PerfilDaEmpresa />
        <EtiquetasCard />
        <AlertasCard />
      </div>
    );
  return <DemoProfile />;
}

/** Assinatura da empresa; se o pagamento ainda não foi feito, leva ao checkout. */
export function EmpresaAssinatura() {
  const paid = useDemoStore((s) => s.paid);
  if (env.USE_MOCK_AUTH && !paid)
    return (
      <div className="mx-auto flex w-full max-w-[860px] flex-col gap-6">
        <Header
          title="Assinatura"
          description="Sua assinatura ainda não foi paga. Conclua o pagamento para manter o acesso às oportunidades."
        />
        <section
          aria-labelledby="t-plano"
          className="grid gap-6 rounded-2xl border border-line bg-white p-5 md:grid-cols-2 md:p-7"
        >
          <div className="flex flex-col items-start gap-4">
            <span className="rounded-full bg-warning-tint px-3 py-1 text-sm font-bold text-warning">
              Pagamento pendente
            </span>
            <div>
              <h2 id="t-plano" className="text-xl font-bold">
                {PLAN.name}
              </h2>
              <p className="mt-1 text-[34px] leading-tight font-extrabold tracking-[-0.02em] tabular-nums">
                {currency(PLAN.monthlyPrice)}
                <span className="ml-2 text-base font-normal text-muted-foreground">por mês</span>
              </p>
            </div>
            <p className="text-[15px] text-muted-foreground">
              Pague por Pix ou cartão de crédito. A renovação é mensal e você pode cancelar quando quiser.
            </p>
            <Link href="/checkout" className="ds-btn ds-btn-primary mt-auto">
              Continuar para pagamento
            </Link>
          </div>
          <div className="flex flex-col gap-3 rounded-xl bg-surface p-5">
            <h3 className="text-[17px] font-bold">O que o plano inclui</h3>
            <ul className="flex flex-col gap-2.5">
              {PLAN.benefits.map((b) => (
                <li key={b} className="flex gap-2.5 text-[15px]">
                  <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-[#0c9aa3]" />
                  {b}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    );
  return <EmpresaSubscription />;
}
