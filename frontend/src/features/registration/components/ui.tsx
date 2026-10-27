"use client";
import { useId, type ReactNode } from "react";
import { Check } from "lucide-react";
import { env } from "@/shared/config/env";

// Peças do cadastro no modelo v2: campos grandes, texto de 15–17 px e
// mensagens de erro ligadas ao campo.

export const inputCls =
  "min-h-12 w-full rounded-[10px] border border-[#c9d5e0] bg-white px-3.5 text-[17px] text-ink outline-none focus:border-ink focus:ring-2 focus:ring-[#91b9e7] aria-[invalid=true]:border-[#b42318]";

export function Field({
  label,
  error,
  hint,
  wide = false,
  children,
}: {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  wide?: boolean;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const id = useId();
  const describedBy = error ? `${id}-e` : hint ? `${id}-h` : undefined;
  return (
    <div
      className={`flex min-w-0 flex-col gap-1 ${wide ? "sm:col-span-2" : ""}`}
    >
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": !!error,
        "aria-describedby": describedBy,
      })}
      {error ? (
        <span
          id={`${id}-e`}
          role="alert"
          className="text-[15px] font-semibold text-[#b42318]"
        >
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${id}-h`} className="text-sm text-[#3d5466]">
            {hint}
          </span>
        )
      )}
    </div>
  );
}

/** Barras das etapas com o nome de cada uma (some no celular). */
export function Steps({
  names,
  current,
}: {
  names: string[];
  current: number;
}) {
  return (
    <nav
      aria-label={`Etapa ${current + 1} de ${names.length}: ${names[current]}`}
    >
      <p className="mb-2 text-[15px] font-bold text-[#3d5466]">
        Etapa {current + 1} de {names.length} · {names[current]}
      </p>
      <ol
        className="grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${names.length}, minmax(0, 1fr))`,
        }}
      >
        {names.map((name, i) => (
          <li
            key={name}
            aria-current={i === current ? "step" : undefined}
            className="flex min-w-0 flex-col gap-1.5"
          >
            <span
              aria-hidden
              className="h-1.5 rounded-full"
              style={{
                background:
                  i < current
                    ? "#17603f"
                    : i === current
                      ? "#001e2d"
                      : "#e1e8ef",
              }}
            />
            <span
              className={`hidden truncate text-sm [@media(min-width:768px)_and_(min-height:900px)]:block ${i === current ? "font-extrabold text-ink" : i < current ? "font-medium text-[#17603f]" : "font-medium text-[#3d5466]"}`}
            >
              {name}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function StepCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby="t-etapa"
      className="flex flex-col gap-5 rounded-[18px] border border-line bg-white p-5 sm:px-7 sm:py-5"
    >
      <div>
        <h1
          id="t-etapa"
          className="text-2xl leading-tight font-extrabold tracking-[-0.02em] sm:text-[26px]"
        >
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-base text-[#22394a] sm:text-[17px]">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

export function StepActions({
  onBack,
  backLabel = "Voltar",
  backDisabled = false,
  nextLabel = "Continuar",
  nextDisabled = false,
  nextType = "submit",
  onNext,
}: {
  onBack?: () => void;
  backLabel?: string;
  backDisabled?: boolean;
  nextLabel?: string;
  nextDisabled?: boolean;
  nextType?: "submit" | "button";
  onNext?: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-between gap-3 border-t border-[#eef2f6] pt-4">
      <button
        type="button"
        onClick={onBack}
        disabled={backDisabled || !onBack}
        className="min-h-12 rounded-xl border-[1.5px] border-[#c9d5e0] bg-white px-5 text-base font-bold text-ink hover:border-ink disabled:opacity-45 disabled:hover:border-[#c9d5e0]"
      >
        {backLabel}
      </button>
      <button
        type={nextType}
        onClick={onNext}
        disabled={nextDisabled}
        className="min-h-12 rounded-xl bg-ink px-6 text-base font-bold text-white hover:bg-[#123a52] disabled:bg-[#9aa9b8]"
      >
        {nextLabel}
      </button>
    </div>
  );
}

/** Opções em cartão (porte, forma de pagamento). */
export function ChoiceCards<K extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  columns = "sm:grid-cols-3",
}: {
  legend: string;
  name: string;
  value: K;
  onChange: (k: K) => void;
  options: { k: K; label: string; note?: string }[];
  columns?: string;
}) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-2.5 p-0 text-[15px] font-semibold">{legend}</legend>
      <div className={`grid gap-2.5 ${columns}`}>
        {options.map((o) => {
          const on = o.k === value;
          return (
            <label
              key={o.k}
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl px-3.5 py-3 ${on ? "border-2 border-ink" : "border border-[#c9d5e0] hover:border-[#9aa9b8]"}`}
            >
              <input
                type="radio"
                name={name}
                value={o.k}
                checked={on}
                onChange={() => onChange(o.k)}
                className="mt-0.5 size-5 shrink-0 accent-[#001e2d]"
              />
              <span className="flex flex-col">
                <span className="text-base font-bold">{o.label}</span>
                {o.note && (
                  <span className="text-sm text-[#3d5466]">{o.note}</span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export type PayMethod = "pix" | "card";

/**
 * Plano, forma de pagamento e aceite. No teste não pedimos número de cartão:
 * nada é cobrado e o site não deve guardar dados de cartão.
 */
export function PaymentChoice({
  plan,
  price,
  method,
  onMethod,
  accepted,
  onAccepted,
  error,
}: {
  plan: string;
  price: string;
  method: PayMethod;
  onMethod: (m: PayMethod) => void;
  accepted: boolean;
  onAccepted: (v: boolean) => void;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-[#f6f9fb] px-4 py-3">
        <span className="text-[17px] font-bold">{plan}</span>
        <span className="text-[17px]">
          <strong className="text-[22px] tabular-nums">{price}</strong> por mês
        </span>
      </div>
      <ChoiceCards<PayMethod>
        legend="Forma de pagamento"
        name="metodo"
        value={method}
        onChange={onMethod}
        columns="grid-cols-2"
        options={[
          { k: "pix", label: "Pix" },
          { k: "card", label: "Cartão de crédito" },
        ]}
      />
      <p className="rounded-xl bg-[#f6f9fb] px-4 py-3 text-[15px] text-[#22394a]">
        {env.USE_MOCK_AUTH
          ? method === "pix"
            ? "Ambiente de teste: o Pix é simulado e confirmado na hora. Nada é cobrado."
            : "Ambiente de teste: não informe dados de cartão. O pagamento é simulado e nada é cobrado."
          : method === "pix"
            ? "Ao continuar, mostramos o QR Code e o código “copia e cola”. O acesso é liberado assim que o Pix é confirmado."
            : "Ao continuar, você informa o cartão no ambiente seguro do provedor de pagamento. O Atlas não guarda dados de cartão."}
      </p>
      <label className="flex cursor-pointer items-start gap-3 text-[15px] text-[#22394a]">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => onAccepted(e.target.checked)}
          className="mt-0.5 size-[22px] shrink-0 accent-[#001e2d]"
        />
        <span>
          {env.USE_MOCK_AUTH
            ? "Entendo que este pagamento é uma simulação, sem cobrança."
            : "Li e aceito os Termos de uso e a Política de privacidade. A assinatura renova todo mês e pode ser cancelada quando quiser."}
        </span>
      </label>
      {error && (
        <p role="alert" className="text-[15px] font-semibold text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}

export function Done({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 py-2 text-center">
      <span
        aria-hidden
        className="inline-flex size-[72px] items-center justify-center rounded-[20px] bg-[#e7f5ee] text-[#17603f]"
      >
        <Check size={36} strokeWidth={2.4} />
      </span>
      {children}
    </div>
  );
}

export function TestNote({ children }: { children: ReactNode }) {
  if (!env.USE_MOCK_REGISTRATION) return null;
  return (
    <p className="rounded-xl bg-tint px-4 py-2.5 text-[15px] text-ink">
      {children}
    </p>
  );
}
