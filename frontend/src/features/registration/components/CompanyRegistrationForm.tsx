"use client";
import { usePrices } from "@/features/planos/hooks";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileText, Upload } from "lucide-react";
import { env } from "@/shared/config/env";
import { PLAN, currency } from "@/shared/config/product";
import { useDemoStore } from "@/features/empresa/store";
import { beginCheckout } from "@/features/billing/api";
import { responsibleStepSchema } from "../schemas/registration-schemas";
import { RequisitosSenha } from "@/shared/components/RequisitosSenha";
import {
  companyDetailsSchema,
  companyProfileSchema,
  documentError,
} from "../schemas/company-schema";
import { submitRegistration } from "../api";
import type { RegistrationResult } from "../types";
import type { CompanyFields } from "./CompanyFields";
import { companyDraft } from "../company-draft";
import {
  ChoiceCards,
  Done,
  Field,
  PaymentChoice,
  StepActions,
  StepCard,
  Steps,
  TestNote,
  inputCls,
  type PayMethod,
} from "./ui";

const STEPS = [
  "Conta",
  "Empresa",
  "Perfil",
  "Documentos",
  "Validação",
  "Pagamento",
  "Conclusão",
];
const TITLES = [
  "Criar conta de Empresa",
  "Dados da empresa",
  "Perfil da empresa",
  "Documento da empresa",
  "Validação do cadastro",
  "Plano e pagamento",
  "Sua empresa está pronta para usar o Atlas",
];
const descriptions = (price: string) => [
  "Comece com os dados de quem representa a empresa.",
  "Dados cadastrais e porte do seu negócio.",
  "O que a empresa faz e onde está. É assim que achamos as oportunidades certas.",
  "Envie o comprovante para a verificação automática.",
  "Conferimos os dados e o documento enviados.",
  `Plano ${PLAN.name}, ${price} por mês. Escolha como prefere pagar.`,
  "Pagamento confirmado. Sua área já está liberada.",
];
const UFS =
  "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(
    " ",
  );

const formatCnae = (v: string) => {
  const d = v.replace(/\D/g, "");
  return d.length === 7
    ? `${d.slice(0, 4)}-${d.slice(4, 5)}/${d.slice(5)}`
    : v.trim();
};

export function CompanyRegistrationForm() {
  const prices = usePrices();
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [scenario, setScenario] = useState("validado");
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const [method, setMethod] = useState<PayMethod>("pix");
  const [accepted, setAccepted] = useState(false);
  const [payError, setPayError] = useState<string>();
  const fileInput = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const {
    register,
    getValues,
    setValue,
    control,
    reset,
    subscribe,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<CompanyFields>({
    defaultValues: { size: "ME", tradeName: "", state: "CE" },
  });
  const size = useWatch({ control, name: "size" });
  const senha = useWatch({ control, name: "senha" });

  // O rascunho fica neste navegador (nunca senhas, arquivos ou pagamento).
  useEffect(() => {
    const draft = companyDraft.load();
    if (draft)
      reset({
        size: "ME",
        state: "CE",
        ...draft,
        senha: "",
        confirmarSenha: "",
      });
    return subscribe({
      formState: { values: true },
      callback: ({ values }) => companyDraft.save(values),
    });
  }, [reset, subscribe]);

  const mutation = useMutation({
    mutationFn: submitRegistration,
    onSuccess: (r) => {
      setResult(r);
      setStep(4);
      client.clear();
      if (env.USE_MOCK_AUTH) {
        const v = getValues();
        const store = useDemoStore.getState();
        store.setValidation(r.status);
        store.setPaid(false);
        const cnaes = v.cnae
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean)
          .map((c) => ({ cod: formatCnae(c), desc: "" }));
        store.updateProfile({
          name: v.name,
          cnpj: v.cnpj,
          email: v.email,
          phone: v.phone,
          cnae: v.cnae.split(",")[0]?.replace(/\D/g, "") ?? "",
          cnaes,
          city: v.city,
          state: v.state.toUpperCase(),
          size: v.size,
        });
      }
    },
    onError: () => {
      setStep(3);
      setFileError("Não foi possível enviar. Tente novamente.");
    },
  });

  const payment = useMutation({
    mutationFn: () => beginCheckout(method),
    onSuccess: (r) => {
      if (r.status === "demo_confirmed" && env.USE_MOCK_AUTH) {
        useDemoStore.getState().setPaid(true);
        companyDraft.clear();
        setStep(6);
      } else if (r.url) window.location.assign(r.url);
    },
    onError: () =>
      setPayError("Não foi possível concluir o pagamento. Tente novamente."),
  });

  function next() {
    clearErrors();
    const schema = [
      responsibleStepSchema,
      companyDetailsSchema,
      companyProfileSchema,
    ][step];
    if (schema) {
      const parsed = schema.safeParse(getValues());
      if (!parsed.success) {
        for (const issue of parsed.error.issues)
          setError(
            String(issue.path[0]) as keyof CompanyFields,
            { message: issue.message },
            { shouldFocus: true },
          );
        return;
      }
      setStep(step + 1);
    } else if (step === 3) {
      const error = documentError(file);
      setFileError(error);
      if (error || !file) return;
      const form = new FormData();
      Object.entries(getValues()).forEach(([k, v]) => form.set(k, v));
      form.set("document", file);
      form.set("scenario", scenario);
      setResult(null);
      setStep(4);
      mutation.mutate(form);
    }
  }

  const err = (k: keyof CompanyFields) => errors[k]?.message;
  const status = result?.status;
  const checks =
    status === "validado"
      ? ["ok", "ok", "ok"]
      : status === "pendencia"
        ? ["ok", "ok", "bad"]
        : ["ok", "ok", "wait"];

  return (
    <div className="flex flex-col gap-4">
      <Steps names={STEPS} current={step} />
      <StepCard title={TITLES[step]} description={descriptions(currency(prices.empresa))[step]}>
        {step === 0 && (
          <TestNote>
            Ambiente de teste: cadastro, análise e pagamento simulados, sem
            cobrança.
          </TestNote>
        )}

        {step < 4 && (
          <form
            // POST: se enviar antes do JS carregar, a senha não vai para o endereço.
            method="post"
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            {step === 0 && (
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <Field
                  label="Nome do responsável"
                  error={err("responsavelNome")}
                >
                  {(p) => (
                    <input
                      {...p}
                      {...register("responsavelNome")}
                      autoComplete="name"
                      className={inputCls}
                    />
                  )}
                </Field>
                <Field label="E-mail" error={err("email")}>
                  {(p) => (
                    <input
                      {...p}
                      {...register("email")}
                      type="email"
                      autoComplete="email"
                      placeholder="voce@empresa.com.br"
                      className={inputCls}
                    />
                  )}
                </Field>
                <Field label="Senha" error={err("senha")}>
                  {(p) => (
                    <input
                      {...p}
                      {...register("senha")}
                      type="password"
                      autoComplete="new-password"
                      className={inputCls}
                    />
                  )}
                </Field>
                <Field label="Confirmar senha" error={err("confirmarSenha")}>
                  {(p) => (
                    <input
                      {...p}
                      {...register("confirmarSenha")}
                      type="password"
                      autoComplete="new-password"
                      className={inputCls}
                    />
                  )}
                </Field>
                <div className="sm:col-span-2">
                  <RequisitosSenha id="senha-requisitos" senha={senha ?? ""} />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <Field label="CNPJ" error={err("cnpj")}>
                  {(p) => (
                    <input
                      {...p}
                      {...register("cnpj")}
                      inputMode="numeric"
                      placeholder="00.000.000/0000-00"
                      className={inputCls}
                    />
                  )}
                </Field>
                <Field label="Razão social" error={err("name")}>
                  {(p) => (
                    <input
                      {...p}
                      {...register("name")}
                      autoComplete="organization"
                      className={inputCls}
                    />
                  )}
                </Field>
                <Field
                  label="Nome fantasia (opcional)"
                  error={err("tradeName")}
                >
                  {(p) => (
                    <input
                      {...p}
                      {...register("tradeName")}
                      className={inputCls}
                    />
                  )}
                </Field>
                <Field label="Telefone com DDD" error={err("phone")}>
                  {(p) => (
                    <input
                      {...p}
                      {...register("phone")}
                      type="tel"
                      autoComplete="tel"
                      placeholder="(85) 99999-9999"
                      className={inputCls}
                    />
                  )}
                </Field>
                <div className="sm:col-span-2">
                  <ChoiceCards<CompanyFields["size"]>
                    legend="Porte da empresa"
                    name="porte"
                    value={size}
                    onChange={(v) => setValue("size", v, { shouldDirty: true })}
                    options={[
                      {
                        k: "ME",
                        label: "Microempresa (ME)",
                        note: "Até R$ 360 mil por ano",
                      },
                      {
                        k: "EPP",
                        label: "Pequeno porte (EPP)",
                        note: "Até R$ 4,8 milhões por ano",
                      },
                      {
                        k: "Outros",
                        label: "Demais empresas",
                        note: "Acima de R$ 4,8 milhões",
                      },
                    ]}
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <Field label="Área de atuação" error={err("area")}>
                  {(p) => (
                    <input
                      {...p}
                      {...register("area")}
                      placeholder="Ex.: tecnologia, alimentação, limpeza"
                      className={inputCls}
                    />
                  )}
                </Field>
                <Field
                  label="CNAEs"
                  error={err("cnae")}
                  hint="Estão no cartão CNPJ. Até 10, separados por vírgula."
                >
                  {(p) => (
                    <input
                      {...p}
                      {...register("cnae")}
                      inputMode="numeric"
                      placeholder="Ex.: 6201501, 4751201"
                      className={inputCls}
                    />
                  )}
                </Field>
                <Field
                  label="O que a empresa faz"
                  error={err("activities")}
                  wide
                >
                  {(p) => (
                    <textarea
                      {...p}
                      {...register("activities")}
                      rows={2}
                      placeholder="Descreva em poucas palavras os produtos ou serviços"
                      className={`${inputCls} resize-y py-3`}
                    />
                  )}
                </Field>
                <div className="grid gap-x-5 gap-y-4 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_140px]">
                  <Field label="Município" error={err("city")}>
                    {(p) => (
                      <input
                        {...p}
                        {...register("city")}
                        autoComplete="address-level2"
                        className={inputCls}
                      />
                    )}
                  </Field>
                  <Field label="UF" error={err("state")}>
                    {(p) => (
                      <select
                        {...p}
                        {...register("state")}
                        autoComplete="address-level1"
                        className={inputCls}
                      >
                        {UFS.map((u) => (
                          <option key={u}>{u}</option>
                        ))}
                      </select>
                    )}
                  </Field>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col gap-3.5">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-bold">
                    Comprovante cadastral da empresa
                  </h2>
                  <span className="text-sm font-semibold text-ink-3">
                    Obrigatório
                  </span>
                </div>
                <p className="text-[15px] text-ink-2">
                  Pode ser o cartão CNPJ ou o contrato social. Usamos para
                  confirmar que a empresa existe e está ativa.
                </p>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  aria-label="Escolher arquivo"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setFile(f);
                    setFileError(f ? documentError(f) : undefined);
                    setResult(null);
                  }}
                />
                {file ? (
                  <div
                    className={`flex items-center gap-3.5 rounded-xl border-[1.5px] p-4 ${fileError ? "border-danger bg-danger-tint" : "border-success bg-[#f3faf6]"}`}
                  >
                    <span
                      aria-hidden
                      className="inline-flex size-11 flex-none items-center justify-center rounded-lg bg-white"
                    >
                      <FileText
                        size={22}
                        className={
                          fileError ? "text-danger" : "text-success"
                        }
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold break-all">{file.name}</p>
                      <p
                        className={`text-sm font-semibold ${fileError ? "text-danger" : "text-success"}`}
                      >
                        {fileError ??
                          `Arquivo pronto para envio · ${Math.max(1, Math.round(file.size / 1024))} KB`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setFileError(undefined);
                        if (fileInput.current) fileInput.current.value = "";
                      }}
                      className="min-h-11 px-3 text-[15px] font-bold underline"
                    >
                      Remover
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    aria-describedby={fileError ? "doc-erro" : undefined}
                    className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#9aa9b8] bg-surface p-6 hover:border-ink"
                  >
                    <Upload size={32} aria-hidden className="text-ink-3" />
                    <span className="text-[17px] font-bold">
                      Escolher arquivo
                    </span>
                    <span className="text-[15px] text-ink-3">
                      PDF, JPG ou PNG de até 10 MB
                    </span>
                  </button>
                )}
                {fileError && !file && (
                  <p
                    id="doc-erro"
                    role="alert"
                    className="text-[15px] font-semibold text-danger"
                  >
                    {fileError}
                  </p>
                )}
                {env.USE_MOCK_REGISTRATION && (
                  <Field label="Resultado da verificação (só no teste)">
                    {(p) => (
                      <select
                        {...p}
                        value={scenario}
                        onChange={(e) => setScenario(e.target.value)}
                        className={inputCls}
                      >
                        <option value="validado">Cadastro validado</option>
                        <option value="pendencia">Documento não confere</option>
                        <option value="revisao_manual">
                          Documento ilegível (revisão da equipe)
                        </option>
                      </select>
                    )}
                  </Field>
                )}
              </div>
            )}

            <StepActions
              backDisabled={step === 0}
              onBack={() => {
                clearErrors();
                setStep(step - 1);
              }}
              nextLabel={step === 3 ? "Enviar para verificação" : "Continuar"}
            />
          </form>
        )}

        {step === 4 && (
          <div className="flex flex-col gap-5">
            {mutation.isPending || !result ? (
              <div
                role="status"
                className="flex items-center gap-3 rounded-xl bg-surface p-5 text-[17px] font-semibold"
              >
                <span
                  aria-hidden
                  className="size-5 animate-spin rounded-full border-2 border-[#9aa9b8] border-t-ink"
                />
                Conferindo os dados e o documento…
              </div>
            ) : (
              <>
                <div
                  role="status"
                  className="rounded-xl border p-5"
                  style={{
                    background:
                      status === "validado"
                        ? "#e7f5ee"
                        : status === "pendencia"
                          ? "#fef3c7"
                          : "#eef2f6",
                    borderColor:
                      status === "validado"
                        ? "#bfe3cf"
                        : status === "pendencia"
                          ? "#f1d98a"
                          : "#d5dee7",
                  }}
                >
                  <p
                    className="text-xl font-extrabold"
                    style={{
                      color:
                        status === "validado"
                          ? "#17603f"
                          : status === "pendencia"
                            ? "#6b4e00"
                            : "#22394a",
                    }}
                  >
                    {status === "validado"
                      ? "Cadastro validado"
                      : status === "pendencia"
                        ? "Encontramos uma pendência"
                        : "Cadastro em revisão"}
                  </p>
                  <p className="mt-1 text-base text-ink-2">
                    {status === "validado"
                      ? "Está tudo certo. Agora é só escolher a forma de pagamento."
                      : status === "pendencia"
                        ? "O documento enviado não corresponde ao CNPJ informado. Envie o cartão CNPJ ou o contrato social desta empresa."
                        : "Não conseguimos ler o documento automaticamente. Nossa equipe vai conferir e avisar você por e-mail."}
                  </p>
                </div>
                <ul className="flex flex-col">
                  {[
                    "CNPJ válido",
                    "Dados da empresa conferem",
                    "Documento legível e do mesmo CNPJ",
                  ].map((nome, i) => {
                    const c = checks[i];
                    return (
                      <li
                        key={nome}
                        className="flex items-center gap-3 border-t border-line-soft py-3 text-base"
                      >
                        <span className="flex-1">{nome}</span>
                        <span
                          className="text-sm font-bold"
                          style={{
                            color:
                              c === "ok"
                                ? "#17603f"
                                : c === "bad"
                                  ? "#6b4e00"
                                  : "#22394a",
                          }}
                        >
                          {c === "ok"
                            ? "Conferido"
                            : c === "bad"
                              ? "Não confere"
                              : "Em revisão"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            <StepActions
              nextType="button"
              backLabel="Corrigir dados"
              backDisabled={mutation.isPending}
              onBack={() => setStep(1)}
              nextLabel={
                status === "pendencia"
                  ? "Enviar outro documento"
                  : "Ir para o pagamento"
              }
              nextDisabled={
                mutation.isPending || !status || status === "revisao_manual"
              }
              onNext={() => {
                if (status === "pendencia") {
                  setFile(null);
                  setFileError(undefined);
                  setStep(3);
                } else if (status === "validado") setStep(5);
              }}
            />
          </div>
        )}

        {step === 5 && status === "validado" && (
          <div className="flex flex-col gap-5">
            <PaymentChoice
              plan={PLAN.name}
              price={currency(prices.empresa)}
              method={method}
              onMethod={setMethod}
              accepted={accepted}
              onAccepted={setAccepted}
              error={payError}
            />
            <StepActions
              nextType="button"
              backDisabled={payment.isPending}
              onBack={() => setStep(4)}
              nextLabel={
                payment.isPending
                  ? "Processando…"
                  : method === "pix"
                    ? `Gerar Pix de ${currency(prices.empresa)}`
                    : `Pagar ${currency(prices.empresa)}`
              }
              nextDisabled={!accepted || payment.isPending}
              onNext={() => {
                setPayError(undefined);
                payment.mutate();
              }}
            />
          </div>
        )}

        {step === 6 && (
          <Done>
            <p className="max-w-[460px] text-[17px] text-ink-2">
              Pronto! Agora você já pode ver as oportunidades que combinam com o
              perfil da sua empresa.
            </p>
            <Link
              href="/empresa/dashboard"
              className="inline-flex min-h-14 items-center rounded-xl bg-ink px-6 text-[17px] font-extrabold text-white hover:bg-primary-hover"
            >
              Ver minhas oportunidades
            </Link>
          </Done>
        )}
      </StepCard>
      {step < 6 && (
        <p className="text-center text-sm text-ink-3">
          Já tem conta?{" "}
          <Link
            href="/login"
            className="font-bold text-ink underline underline-offset-4"
          >
            Entrar
          </Link>
        </p>
      )}
    </div>
  );
}
