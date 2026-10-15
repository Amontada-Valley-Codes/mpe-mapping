"use client";
import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { PLANS, currency } from "@/shared/config/product";
import { submitGestorRegistration } from "../gestor-api";
import { gestorRegistrationSchema } from "../schemas/gestor-schema";
import {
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

type Fields = z.infer<typeof gestorRegistrationSchema>;
const plan = PLANS.find((p) => p.role === "gestor")!;
const price = currency(plan.monthlyPrice);
const STEPS = ["Conta", "Pagamento", "Conclusão"];
const TITLES = [
  "Criar conta de Gestor Público",
  "Plano e pagamento",
  "Seu painel está pronto",
];
const DESCRIPTIONS = [
  "Seus dados de acesso e o órgão em que você trabalha.",
  `Plano Gestor Público, ${price} por mês. Escolha como prefere pagar.`,
  "Pagamento confirmado. Os indicadores do seu município já estão disponíveis.",
];

export function GestorRegistrationForm() {
  const client = useQueryClient();
  const [step, setStep] = useState(0);
  const [method, setMethod] = useState<PayMethod>("pix");
  const [accepted, setAccepted] = useState(false);
  const [sending, setSending] = useState(false);
  const [payError, setPayError] = useState<string>();
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<Fields>({
    resolver: zodResolver(gestorRegistrationSchema),
    mode: "onBlur",
  });

  const toPayment = handleSubmit(() => setStep(1));

  async function pay() {
    setPayError(undefined);
    setSending(true);
    const form = new FormData();
    Object.entries(getValues()).forEach(([k, v]) =>
      form.set(k, String(v ?? "")),
    );
    try {
      const result = await submitGestorRegistration({}, form);
      if (result.fieldErrors) {
        Object.entries(result.fieldErrors).forEach(([key, message]) =>
          setError(key as keyof Fields, { message }),
        );
        setStep(0);
      } else if (result.error) setPayError(result.error);
      else if (result.success) {
        client.clear();
        setStep(2);
      }
    } catch {
      setPayError("Não foi possível concluir o cadastro. Tente novamente.");
    } finally {
      setSending(false);
    }
  }

  const err = (k: keyof Fields) => errors[k]?.message;

  return (
    <div className="flex flex-col gap-4">
      <Steps names={STEPS} current={step} />
      <StepCard title={TITLES[step]} description={DESCRIPTIONS[step]}>
        {step === 0 && (
          <form noValidate onSubmit={toPayment} className="flex flex-col gap-5">
            <TestNote>
              Ambiente de teste: cadastro e pagamento simulados, sem cobrança.
            </TestNote>
            <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <Field label="Nome completo" error={err("responsavelNome")}>
                {(p) => (
                  <input
                    {...p}
                    {...register("responsavelNome")}
                    autoComplete="name"
                    className={inputCls}
                  />
                )}
              </Field>
              <Field label="E-mail institucional" error={err("email")}>
                {(p) => (
                  <input
                    {...p}
                    {...register("email")}
                    type="email"
                    autoComplete="email"
                    placeholder="nome@prefeitura.ce.gov.br"
                    className={inputCls}
                  />
                )}
              </Field>
              <Field label="Órgão ou instituição" error={err("orgao")} wide>
                {(p) => (
                  <input
                    {...p}
                    {...register("orgao")}
                    autoComplete="organization"
                    placeholder="Ex.: Prefeitura de Aquiraz, SEBRAE-CE"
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
              {Object.keys(errors).length === 0 && (
                <p className="text-sm text-[#3d5466] sm:col-span-2">
                  A senha precisa de 8 ou mais caracteres, com letra maiúscula,
                  minúscula, número e símbolo.
                </p>
              )}
            </div>
            <StepActions backDisabled nextLabel="Continuar para o pagamento" />
          </form>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-5">
            <PaymentChoice
              plan="Gestor Público"
              price={price}
              method={method}
              onMethod={setMethod}
              accepted={accepted}
              onAccepted={setAccepted}
              error={payError}
            />
            <StepActions
              nextType="button"
              backDisabled={sending}
              onBack={() => setStep(0)}
              nextLabel={
                sending
                  ? "Processando…"
                  : method === "pix"
                    ? `Gerar Pix de ${price}`
                    : `Pagar ${price}`
              }
              nextDisabled={!accepted || sending}
              onNext={() => void pay()}
            />
          </div>
        )}

        {step === 2 && (
          <Done>
            <Link
              href="/gestor/dashboard"
              className="inline-flex min-h-[52px] items-center rounded-xl bg-ink px-6 text-[17px] font-bold text-white hover:bg-[#123a52]"
            >
              Abrir o painel
            </Link>
          </Done>
        )}
      </StepCard>
      {step < 2 && (
        <p className="text-center text-sm text-[#3d5466]">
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
