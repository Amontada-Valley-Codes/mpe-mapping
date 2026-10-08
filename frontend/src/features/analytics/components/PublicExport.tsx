"use client";
import { useState } from "react";
import { Download, LockKeyhole } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { PremiumPrompt } from "@/features/billing/components/PremiumPrompt";
import type { GestorAccess } from "@/features/billing/gestor-access";
import type { PublicFilters } from "../public-contracts";
import { exportMunicipalComparison } from "../api/export-comparison";
import type {
  ComparisonInput,
  ComparisonSection,
} from "../comparison-contracts";
import { exportPremiumSection } from "../api/export-section";
import type { AnalyticsSection } from "../premium-catalog";
import { exportPublicAnalytics } from "../api/export";

export function PublicExport({
  access,
  filters,
  complete = false,
  section,
  comparison,
}: {
  access: GestorAccess;
  filters: PublicFilters;
  complete?: boolean;
  section?: AnalyticsSection;
  comparison?: { section: ComparisonSection; input: ComparisonInput };
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  async function download() {
    if (!access.premium) {
      setOpen(true);
      return;
    }
    setPending(true);
    setSuccess(false);
    setError("");
    try {
      const result = comparison
        ? await exportMunicipalComparison(comparison.section, comparison.input)
        : section
          ? await exportPremiumSection(section, filters)
          : await exportPublicAnalytics(filters, complete);
      if (!result.ok) {
        if ("premiumRequired" in result && result.premiumRequired)
          setOpen(true);
        else setError(result.message);
        return;
      }
      const url = URL.createObjectURL(
        new Blob([result.csv], { type: "text/csv;charset=utf-8" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = comparison
        ? "atlas-comparacao-" + comparison.section + ".csv"
        : section
          ? "atlas-gestor-" + section + ".csv"
          : "atlas-poder-publico.csv";
      anchor.click();
      setSuccess(true);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Não foi possível exportar. Tente novamente.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button
        variant="outline"
        disabled={pending}
        onClick={() => void download()}
      >
        <Download size={15} />
        {pending
          ? "Exportando..."
          : comparison
            ? "Exportar comparação"
            : section
              ? "Exportar seção"
              : "Exportar"}
        {!access.premium && (
          <LockKeyhole size={13} aria-label="Plano Gestor Público" />
        )}
      </Button>
      <span className="text-[11px] text-slate-500">
        {section
          ? "CSV · filtros aplicados"
          : access.premium
            ? "Arquivo CSV"
            : "Recurso do plano Gestor Público"}
      </span>
      {success && (
        <p role="status" className="text-xs text-emerald-700">
          Arquivo CSV gerado. O download foi iniciado.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
      <PremiumPrompt open={open} onOpenChange={setOpen} />
    </div>
  );
}
