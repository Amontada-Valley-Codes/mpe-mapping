"use client";
import { useRef } from "react";
import { documentError } from "../schemas/company-schema";
export function CompanyDocumentStep({
  file,
  onChange,
  error,
  status,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  status: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-sm border border-slate-200 p-5">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-medium">Documento da empresa</h3>
        <span className="text-xs text-slate-500">Obrigatório</span>
      </div>
      <p className="mt-2 text-sm text-slate-500">
        Comprovante cadastral · PDF, JPG ou PNG · até 10 MB
      </p>
      <label className="field mt-4">
        Selecionar ou substituir arquivo
        <input
          ref={input}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          aria-invalid={!!error}
          aria-describedby="company-document-status"
          onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        />
      </label>
      <p className="mt-3 break-all text-sm">
        {file?.name ?? "Nenhum arquivo selecionado"}
      </p>
      <p
        id="company-document-status"
        role={error ? "alert" : "status"}
        className={error ? "field-error mt-2" : "mt-2 text-xs text-slate-500"}
      >
        {error ?? (file && documentError(file) ? "Documento inválido" : status)}
      </p>
      {file && (
        <button
          type="button"
          className="mt-4 text-sm text-blue-700 underline"
          onClick={() => {
            onChange(null);
            if (input.current) input.current.value = "";
          }}
        >
          Remover arquivo
        </button>
      )}
    </div>
  );
}
