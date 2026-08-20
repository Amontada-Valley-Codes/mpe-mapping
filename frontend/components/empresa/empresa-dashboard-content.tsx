"use client";

import { Building2, FileText, Target, WalletCards } from "lucide-react";

import { MetricCard } from "@/components/dashboard/metric-card";
import { EmpresaOportunidadesResumo } from "@/components/empresa/empresa-oportunidades-resumo";
import { EmpresaPerfilResumo } from "@/components/empresa/empresa-perfil-resumo";

import { editaisMock } from "@/mocks/editais.mock";
import { empresaLogadaMock } from "@/mocks/empresa-logada.mock";

export function EmpresaDashboardContent() {
  const empresa = empresaLogadaMock;

  // Editais considerados compatíveis com a empresa
  const editaisCompativeis = editaisMock.filter(
    (edital) => (edital.compatibilidade ?? 0) >= 60,
  );

  // Editais compatíveis que ainda estão abertos
  const editaisAbertos = editaisCompativeis.filter(
    (edital) => edital.status === "Aberto",
  );

  // Soma apenas das oportunidades abertas e compatíveis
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
        <h1 className="text-3xl font-bold tracking-tight">Minha empresa</h1>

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

      <div className="grid items-start gap-4 xl:grid-cols-1">
        <EmpresaOportunidadesResumo />

        {/* <EmpresaPerfilResumo /> */}
      </div>
    </div>
  );
}
