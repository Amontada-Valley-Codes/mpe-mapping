"use client";
import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { PremiumPrompt } from "@/features/billing/components/PremiumPrompt";
import type { GestorAccess } from "@/features/billing/gestor-access";

type Built =
  | { ok: true; csv: string; filename: string }
  | { ok: false; message: string; premiumRequired?: boolean };

/** Botões "Baixar PDF" (impressão) e "Baixar CSV" das telas do Gestor. */
export function GestorExport({
  access,
  build,
}: {
  access: GestorAccess;
  /** Monta a planilha: no servidor (telas de análise) ou na página (comparação). */
  build: () => Promise<Built> | Built;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function download() {
    if (!access.premium) {
      setOpen(true);
      return;
    }
    setPending(true);
    setDone(false);
    setError("");
    try {
      const result = await build();
      if (!result.ok) {
        if (result.premiumRequired) setOpen(true);
        else setError(result.message);
        return;
      }
      const url = URL.createObjectURL(
        new Blob([result.csv], { type: "text/csv;charset=utf-8" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDone(true);
    } catch {
      setError("Não foi possível gerar a planilha. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="no-print flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="ds-btn ds-btn-outline" onClick={() => window.print()}>
          <FileText size={16} aria-hidden />
          Baixar PDF
        </button>
        <button
          type="button"
          className="ds-btn ds-btn-outline"
          disabled={pending}
          onClick={() => void download()}
        >
          <Download size={16} aria-hidden />
          {pending ? "Preparando planilha…" : "Baixar CSV"}
        </button>
      </div>
      <p role="status" className="text-sm text-[#0b6b4a]">
        {done ? "Planilha pronta. O download começou." : ""}
      </p>
      {error && (
        <p role="alert" className="text-sm font-semibold text-[#b42318]">
          {error}
        </p>
      )}
      <PremiumPrompt open={open} onOpenChange={setOpen} />
    </div>
  );
}
