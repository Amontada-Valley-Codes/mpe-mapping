"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/shared/ui/button";
import { env } from "@/shared/config/env";
import { useDemoStore } from "@/features/empresa/store";
import { responsibleStepSchema } from "../schemas/registration-schemas";
import {
  companyDetailsSchema,
  companyProfileSchema,
  documentError,
} from "../schemas/company-schema";
import { submitRegistration } from "../api";
import { VALIDATION_LABELS, type RegistrationResult } from "../types";
import { CompanyDocumentStep } from "./CompanyDocumentStep";
import { CompanyPaymentStep } from "./CompanyPaymentStep";
import { CompanyFields } from "./CompanyFields";
import { companyDraft } from "../company-draft";
const steps = [
  "Conta",
  "Empresa",
  "Perfil",
  "Documentos",
  "Validação",
  "Pagamento",
  "Conclusão",
];
const titles = [
  "Criar conta de Empresa",
  "Dados da empresa",
  "Perfil da empresa",
  "Documentos",
  "Validação do cadastro",
  "Plano e pagamento",
  "Sua empresa está pronta para utilizar o Atlas.",
];
const descriptions = [
  "Comece com os dados de quem representa a empresa.",
  "Informe os dados cadastrais do seu negócio.",
  "Conte o que sua empresa faz e onde está localizada.",
  "Selecione o comprovante para análise cadastral.",
  "Acompanhe a verificação dos dados e documentos.",
  "Confira o plano e a forma de pagamento.",
  "Acesse sua área para continuar.",
];
export function CompanyRegistrationForm() {
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [scenario, setScenario] = useState("validado");
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const client = useQueryClient();
  const {
    register,
    getValues,
    reset,
    subscribe,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<CompanyFields>({ defaultValues: { size: "ME", tradeName: "" } });
  useEffect(() => {
    const draft = companyDraft.load();
    if (draft) reset({ ...draft, senha: "", confirmarSenha: "" });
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
        store.updateProfile({
          name: v.name,
          cnpj: v.cnpj,
          email: v.email,
          phone: v.phone,
          cnae: v.cnae,
          city: v.city,
          state: v.state.toUpperCase(),
          size: v.size,
        });
        if (file)
          store.addDocument({
            name: file.name,
            size: file.size,
            status:
              r.status === "validado"
                ? "Validado"
                : r.status === "pendencia"
                  ? "Aguardando correção"
                  : "Em análise",
          });
      }
    },
    onError: () => {
      setStep(3);
      setFileError("Erro no envio. Tente novamente.");
    },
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
  const fileStatus = mutation.isPending
    ? "Enviando"
    : result?.status === "pendencia"
      ? "Necessita correção"
      : result
        ? "Enviado (simulação)"
        : file
          ? "Selecionado · não enviado"
          : "Não enviado";
  return (
    <div>
      <div
        aria-label={`Etapa ${step + 1} de 7: ${steps[step]}`}
        className="mb-6"
      >
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
          Etapa {step + 1} de 7 · {steps[step]}
        </p>
        <div className="mt-3 flex gap-1" aria-hidden="true">
          {steps.map((label, index) => (
            <div
              key={label}
              className={`h-1 flex-1 ${index <= step ? "bg-blue-600" : "bg-slate-100"}`}
            />
          ))}
        </div>
        <ol className="mt-3 hidden justify-between text-[10px] text-slate-500 sm:flex">
          {steps.map((label, index) => (
            <li
              key={label}
              aria-current={index === step ? "step" : undefined}
              className={index === step ? "font-semibold text-blue-700" : ""}
            >
              {label}
            </li>
          ))}
        </ol>
      </div>
      <h1 className="text-3xl font-medium tracking-tight">{titles[step]}</h1>
      <p className="mt-3 mb-6 text-sm leading-6 text-slate-500">
        {descriptions[step]}
      </p>
      {env.USE_MOCK_REGISTRATION && (
        <p className="mb-6 text-xs leading-5 text-slate-500">
          Ambiente de teste: cadastro, análise e pagamento simulados, sem
          criação de conta real ou cobrança.
        </p>
      )}
      {step < 4 && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          <div className="grid gap-5">
            {step < 3 && (
              <CompanyFields step={step} register={register} errors={errors} />
            )}
            {step === 3 && (
              <>
                <CompanyDocumentStep
                  file={file}
                  error={fileError}
                  status={fileStatus}
                  onChange={(f) => {
                    setFile(f);
                    setFileError(f ? documentError(f) : undefined);
                    setResult(null);
                  }}
                />
                {env.USE_MOCK_REGISTRATION && (
                  <label className="field">
                    Cenário de validação para teste
                    <select
                      value={scenario}
                      onChange={(e) => setScenario(e.target.value)}
                    >
                      <option value="validado">
                        Validação automática concluída
                      </option>
                      <option value="pendencia">Pendência para correção</option>
                      <option value="revisao_manual">
                        Exceção para revisão manual
                      </option>
                    </select>
                  </label>
                )}
              </>
            )}
          </div>
          <div className="mt-7 flex justify-between border-t pt-5">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 0}
              onClick={() => {
                clearErrors();
                setStep(step - 1);
              }}
            >
              Voltar
            </Button>
            <Button type="submit">Continuar</Button>
          </div>
        </form>
      )}
      {step === 4 && (
        <div className="space-y-5">
          <div
            role="status"
            aria-live="polite"
            className="border-l-2 border-blue-600 py-2 pl-4"
          >
            <h2 className="font-medium">
              {mutation.isPending
                ? "Analisando informações"
                : result
                  ? VALIDATION_LABELS[result.status]
                  : "Aguardando análise"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {result?.status === "validado"
                ? "Validação concluída. Continue para o plano e pagamento."
                : result?.status === "pendencia"
                  ? "Pendência encontrada. Revise os dados e substitua o documento antes de reenviar."
                  : result?.status === "revisao_manual"
                    ? "Este caso precisa de revisão administrativa. A continuação depende do resultado da análise."
                    : "Aguarde a verificação dos dados e documentos."}
            </p>
          </div>
          <div className="flex justify-between border-t pt-5">
            <Button
              type="button"
              variant="ghost"
              disabled={mutation.isPending}
              onClick={() => {
                setStep(3);
                if (result?.status === "pendencia")
                  setFileError(
                    "Necessita correção. Substitua o documento e reenvie.",
                  );
              }}
            >
              Voltar
            </Button>
            {result?.status === "validado" && (
              <Button type="button" onClick={() => setStep(5)}>
                Continuar
              </Button>
            )}
            {result?.status === "pendencia" && (
              <Button
                type="button"
                onClick={() => {
                  setFile(null);
                  setFileError("Selecione o documento corrigido.");
                  setStep(3);
                }}
              >
                Corrigir documentos
              </Button>
            )}
          </div>
        </div>
      )}
      {step === 5 && result?.status === "validado" && (
        <CompanyPaymentStep
          onBack={() => setStep(4)}
          onComplete={() => {
            useDemoStore.getState().setPaid(true);
            companyDraft.clear();
            setStep(6);
          }}
        />
      )}
      {step === 6 && (
        <Link href="/empresa/dashboard" className="btn-primary">
          Ir para o Atlas
        </Link>
      )}
      {step < 6 && (
        <Link
          href="/login?perfil=empresa"
          className="mt-6 block text-center text-sm text-blue-700"
        >
          Já tenho uma conta
        </Link>
      )}
    </div>
  );
}
