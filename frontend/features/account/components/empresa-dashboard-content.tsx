"use client";

import { Building2, FileText, Target, WalletCards } from "lucide-react";

import { MetricCard } from "@/components/shared/metric-card";
import { EmpresaOportunidadesResumo } from "@/features/opportunities/components/empresa-oportunidades-resumo";

import { editaisMock } from "@/features/opportunities/mocks/editais.mock";
import { empresaLogadaMock } from "@/features/account/mocks/empresa-logada.mock";

export function EmpresaDashboardContent() {
  const empresa = empresaLogadaMock;

  const editaisCompativeis = editaisMock.filter(
    (edital) => (edital.compatibilidade ?? 0) >= 60,
  );

  const editaisAbertos = editaisCompativeis.filter(
    (edital) => edital.status === "Aberto",
  );

  const valorOportunidades = editaisAbertos.reduce(
    (total, edital) => total + edital.valorEstimado,
    0,
  );

  const valorFormatado = valorOportunidades.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Minha empresa
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Acompanhe oportunidades e informações relevantes para o seu negócio.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          titulo="Editais compatíveis"
          valor={editaisCompativeis.length.toString()}
          descricao="oportunidades identificadas"
          icon={FileText}
        />

        <MetricCard
          titulo="Editais abertos"
          valor={editaisAbertos.length.toString()}
          descricao="com prazo disponível"
          icon={Target}
        />

        <MetricCard
          titulo="Valor das oportunidades"
          valor={valorFormatado}
          descricao="editais abertos e compatíveis"
          icon={WalletCards}
        />

        <MetricCard
          titulo="Porte da empresa"
          valor={empresa.porte}
          descricao={`${empresa.setor} • ${empresa.municipio}`}
          icon={Building2}
        />
      </div>

      <EmpresaOportunidadesResumo />
    </div>
  );
}