"use client";
import type { UseFormRegister, FieldErrors } from "react-hook-form";
export type CompanyFields = {
  responsavelNome: string;
  email: string;
  senha: string;
  confirmarSenha: string;
  cnpj: string;
  name: string;
  tradeName: string;
  phone: string;
  area: string;
  activities: string;
  cnae: string;
  city: string;
  state: string;
  size: "ME" | "EPP" | "Outros";
};
const inputs = [
  [
    {
      name: "responsavelNome",
      label: "Nome do responsável",
      autoComplete: "name",
    },
    { name: "email", label: "E-mail", type: "email", autoComplete: "email" },
    {
      name: "senha",
      label: "Senha",
      type: "password",
      autoComplete: "new-password",
    },
    {
      name: "confirmarSenha",
      label: "Confirmar senha",
      type: "password",
      autoComplete: "new-password",
    },
  ],
  [
    { name: "cnpj", label: "CNPJ", placeholder: "00.000.000/0000-00" },
    { name: "name", label: "Razão social", autoComplete: "organization" },
    { name: "tradeName", label: "Nome fantasia (opcional)" },
    { name: "phone", label: "Telefone", type: "tel", autoComplete: "tel" },
  ],
  [
    { name: "area", label: "Área de atuação" },
    { name: "activities", label: "Atividades da empresa" },
    {
      name: "cnae",
      label: "CNAEs",
      placeholder: "7 dígitos por CNAE, separados por vírgulas",
    },
    { name: "city", label: "Município", autoComplete: "address-level2" },
    { name: "state", label: "Estado (UF)", autoComplete: "address-level1" },
  ],
] satisfies {
  name: keyof CompanyFields;
  label: string;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
}[][];

export function CompanyFields({
  step,
  register,
  errors,
}: {
  step: number;
  register: UseFormRegister<CompanyFields>;
  errors: FieldErrors<CompanyFields>;
}) {
  return (
    <>
      {step < 3 &&
        inputs[step].map((field) => (
          <div key={field.name} className="field">
            <label htmlFor={`company-${field.name}`}>{field.label}</label>
            <input
              {...register(field.name)}
              id={`company-${field.name}`}
              type={"type" in field ? field.type : "text"}
              autoComplete={
                "autoComplete" in field ? field.autoComplete : undefined
              }
              placeholder={
                "placeholder" in field ? field.placeholder : undefined
              }
              aria-invalid={!!errors[field.name]}
              aria-describedby={`company-${field.name}-error`}
            />
            {errors[field.name] && (
              <span
                id={`company-${field.name}-error`}
                role="alert"
                className="field-error"
              >
                {errors[field.name]?.message}
              </span>
            )}
          </div>
        ))}
      {step === 0 && (
        <p className="text-xs leading-5 text-slate-500">
          Senha com 8 ou mais caracteres, maiúscula, minúscula, número e
          símbolo. O rascunho fica neste navegador; senhas e arquivos não são
          salvos e devem ser informados novamente após atualizar a página.
        </p>
      )}
      {step === 1 && (
        <p className="text-xs text-slate-500">
          Preenchimento manual. A consulta automática por CNPJ ainda não está
          disponível.
        </p>
      )}
      {step === 2 && (
        <label className="field">
          Porte
          <select {...register("size")}>
            <option>ME</option>
            <option>EPP</option>
            <option>Outros</option>
          </select>
        </label>
      )}
    </>
  );
}
