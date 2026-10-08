"use client";
import { useState } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  FileUp,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/shared/ui/button";
import { env } from "@/shared/config/env";
import {
  responsibleStepSchema,
  cnpjStepSchema,
  cnaesStepSchema,
} from "../schemas/registration-schemas";
import { submitRegistration, checkRegistration } from "../api";
import { VALIDATION_LABELS, type RegistrationResult } from "../types";
import { useDemoStore } from "@/features/empresa/store";
type Fields = {
  responsavelNome: string;
  email: string;
  senha: string;
  confirmarSenha: string;
  cnpj: string;
  name: string;
  cnae: string;
  city: string;
  state: string;
  size: "ME" | "EPP" | "Outros";
};
export function CompanyRegistrationForm() {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [scenario, setScenario] = useState("validado");
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const { register, getValues, setValue, control } = useForm<Fields>({
    defaultValues: { size: "ME", state: "", cnae: "" },
  });
  const watched = useWatch({ control });
  const update = useDemoStore((s) => s.updateProfile);
  const add = useDemoStore((s) => s.addDocument);
  const mutation = useMutation({
    mutationFn: submitRegistration,
    onSuccess: (r) => {
      setResult(r);
      if (env.USE_MOCK_AUTH) useDemoStore.getState().setValidation(r.status);
      setStep(4);
      if (env.USE_MOCK_AUTH) {
        const v = getValues();
        update({
          name: v.name,
          cnpj: v.cnpj,
          email: v.email,
          phone: "",
          cnae: v.cnae,
          city: v.city,
          state: v.state,
          size: v.size,
        });
        if (file)
          add({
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
      setValue("senha", "");
      setValue("confirmarSenha", "");
    },
    onError: () =>
      setError(
        "Não foi possível enviar o cadastro. Confira seus dados e tente novamente.",
      ),
  });
  const statusMutation = useMutation({
    mutationFn: checkRegistration,
    onSuccess: setResult,
    onError: () =>
      setError("Não foi possível consultar o resultado. Tente novamente."),
  });
  function next() {
    setError("");
    const v = getValues();
    if (step === 0) {
      const p = responsibleStepSchema.safeParse(v);
      if (!p.success) {
        setError(p.error.issues[0].message);
        return;
      }
    }
    if (step === 1) {
      const p = cnpjStepSchema.safeParse({ cnpj: v.cnpj });
      if (!p.success) {
        setError(p.error.issues[0].message);
        return;
      }
      if (!v.name || v.name.trim().length < 3) {
        setError("Informe a razão social.");
        return;
      }
    }
    if (step === 2) {
      const p = cnaesStepSchema.safeParse({ cnaes: [v.cnae] });
      if (!p.success) {
        setError(p.error.issues[0].message);
        return;
      }
      if (!v.city || !v.state.match(/^[A-Z]{2}$/)) {
        setError("Informe o município e a sigla do estado em maiúsculas.");
        return;
      }
    }
    setStep(step + 1);
  }
  function submit() {
    setError("");
    if (
      !file ||
      file.size === 0 ||
      file.size > 10 * 1024 * 1024 ||
      !["application/pdf", "image/jpeg", "image/png"].includes(file.type)
    ) {
      setError("Selecione um PDF, JPG ou PNG de até 10 MB.");
      return;
    }
    const form = new FormData();
    for (const [k, v] of Object.entries(getValues())) form.set(k, v);
    form.set("document", file);
    form.set("scenario", scenario);
    mutation.mutate(form);
  }
  function demo() {
    setValue("responsavelNome", "Marina Oliveira");
    setValue("email", "marina@example.com");
    setValue("senha", "AtlasDemo1!");
    setValue("confirmarSenha", "AtlasDemo1!");
    setValue("cnpj", "11.222.333/0001-81");
    setValue("name", "Horizonte Soluções Ltda.");
    setValue("cnae", "6201501");
    setValue("city", "Belo Horizonte");
    setValue("state", "MG");
  }
  return (
    <div>
      <div className="mb-8 h-1 bg-slate-100">
        <div
          className="h-full bg-blue-600 transition-all"
          style={{ width: `${((step + 1) / 5) * 100}%` }}
        />
      </div>
      <p className="editorial-label">
        ETAPA {String(step + 1).padStart(2, "0")} / 05
      </p>
      <h2 className="mt-4 mb-3 text-3xl font-medium tracking-tight">
        {
          [
            "Quem está à frente da empresa?",
            "A identidade do seu negócio.",
            "Onde sua empresa quer atuar?",
            "Prepare o próximo passo.",
            result?.status === "validado"
              ? "Seu cadastro foi validado."
              : result?.status === "pendencia"
                ? "Vamos ajustar seu cadastro."
                : "Seu cadastro está em análise.",
          ][step]
        }
      </h2>
      <p className="mb-8 text-sm leading-7 text-slate-500">
        {
          [
            "Preencha um cadastro de teste para conhecer a jornada da sua empresa.",
            "Informe o CNPJ e a razão social da empresa.",
            "Essas informações ajudam a contextualizar as oportunidades.",
            "Envie um comprovante cadastral ou documento da empresa.",
            "Acompanhe o resultado da verificação dos seus dados.",
          ][step]
        }
      </p>
      {env.USE_MOCK_REGISTRATION && step === 0 && (
        <div className="mb-6 border-l-2 border-blue-400 bg-blue-50 p-4 text-xs leading-6 text-blue-700">
          Cadastro demonstrativo, sem criação de conta real.{" "}
          <button onClick={demo} className="font-semibold underline">
            Preencher exemplo
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (step < 3) next();
          else if (step === 3) submit();
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          {step === 0 && (
            <>
              <label className="field sm:col-span-2">
                Nome do responsável
                <input
                  autoComplete="name"
                  {...register("responsavelNome")}
                  required
                />
              </label>
              <label className="field sm:col-span-2">
                E-mail
                <input
                  type="email"
                  autoComplete="email"
                  {...register("email")}
                  required
                />
              </label>
              <label className="field">
                Senha
                <input
                  type="password"
                  autoComplete="new-password"
                  {...register("senha")}
                  required
                />
              </label>
              <label className="field">
                Confirmar senha
                <input
                  type="password"
                  autoComplete="new-password"
                  {...register("confirmarSenha")}
                  required
                />
              </label>
              <p className="text-xs leading-6 text-slate-400 sm:col-span-2">
                Use pelo menos 8 caracteres, com maiúscula, minúscula, número e
                símbolo.
              </p>
            </>
          )}
          {step === 1 && (
            <>
              <label className="field sm:col-span-2">
                CNPJ
                <input
                  {...register("cnpj")}
                  placeholder="00.000.000/0000-00"
                  required
                />
              </label>
              <label className="field sm:col-span-2">
                Razão social
                <input {...register("name")} required />
              </label>
              <label className="field sm:col-span-2">
                Porte
                <select {...register("size")}>
                  <option>ME</option>
                  <option>EPP</option>
                  <option>Outros</option>
                </select>
              </label>
            </>
          )}
          {step === 2 && (
            <>
              <label className="field sm:col-span-2">
                CNAE principal
                <input {...register("cnae")} placeholder="7 dígitos" required />
              </label>
              <label className="field">
                Estado (UF)
                <input
                  {...register("state")}
                  maxLength={2}
                  placeholder="Ex.: MG"
                  required
                />
              </label>
              <label className="field">
                Município de interesse
                <input {...register("city")} required />
              </label>
            </>
          )}
          {step === 3 && (
            <>
              <label className="field sm:col-span-2 rounded border border-dashed !border-blue-200 bg-blue-50/40 p-6">
                <FileUp size={26} className="mb-2 text-blue-500" />
                Documento da empresa
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  required
                />
                <span className="mt-2 text-xs font-normal text-slate-500">
                  PDF, JPG ou PNG · até 10 MB
                </span>
              </label>
              <div className="text-xs leading-6 text-slate-500 sm:col-span-2">
                <strong className="font-medium text-slate-700">
                  {watched.name}
                </strong>
                <br />
                {watched.cnpj} · {watched.city} / {watched.state}
              </div>
              {env.USE_MOCK_REGISTRATION && (
                <label className="field sm:col-span-2">
                  Resultado a explorar na demonstração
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
          {step === 4 && result && (
            <div className="sm:col-span-2">
              <div className="border-l-2 border-blue-400 bg-blue-50 p-6">
                {result.status === "validado" ? (
                  <ShieldCheck className="mb-4 text-emerald-600" size={30} />
                ) : (
                  <AlertCircle className="mb-4 text-amber-600" size={30} />
                )}
                <h3 className="text-lg font-medium">
                  {VALIDATION_LABELS[result.status]}
                </h3>
                <p className="mt-3 text-sm leading-7 text-slate-500">
                  {result.message ??
                    (result.status === "validado"
                      ? "Os dados passaram pela verificação. Continue para a etapa de pagamento."
                      : result.status === "pendencia"
                        ? "Foi encontrada uma inconsistência. Corrija os documentos antes de continuar."
                        : result.status === "revisao_manual"
                          ? "Uma inconsistência precisa de análise da equipe. Seu cadastro não foi recusado."
                          : "Seus dados foram recebidos e estão sendo verificados.")}
                </p>
              </div>
              {result.status === "validado" ? (
                <Link className="btn-primary mt-6" href="/checkout">
                  Continuar para pagamento
                  <ArrowRight size={15} />
                </Link>
              ) : result.status === "pendencia" ? (
                <Link className="btn-primary mt-6" href="/empresa/documentos">
                  Corrigir documentos
                  <ArrowRight size={15} />
                </Link>
              ) : (
                <Button
                  type="button"
                  className="mt-6"
                  onClick={() => statusMutation.mutate()}
                  disabled={statusMutation.isPending || env.USE_MOCK_AUTH}
                >
                  {statusMutation.isPending
                    ? "Consultando..."
                    : env.USE_MOCK_AUTH
                      ? "Revisão manual simulada"
                      : "Consultar resultado"}
                </Button>
              )}
              {env.USE_MOCK_AUTH && (
                <p className="mt-5 text-xs leading-6 text-slate-400">
                  Resultado simulado. Você está acessando a conta de
                  demonstração Empresa; uma conta com seu e-mail não foi criada.
                </p>
              )}
            </div>
          )}
        </div>
        {error && (
          <p className="field-error mt-5" role="alert">
            {error}
          </p>
        )}
        {step < 4 && (
          <div className="mt-9 flex items-center justify-between border-t pt-6">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 0 || mutation.isPending}
              onClick={() => {
                setError("");
                setStep(step - 1);
              }}
            >
              <ArrowLeft size={14} />
              Voltar
            </Button>
            <Button
              type="submit"
              className="h-11 px-6"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Enviando para análise...
                </>
              ) : step === 3 ? (
                "Enviar para validação"
              ) : (
                "Continuar"
              )}
              <ArrowRight size={15} />
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
