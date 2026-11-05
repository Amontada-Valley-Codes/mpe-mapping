import { notFound } from "next/navigation";
import { AdminPlanDetail } from "@/features/planos/components/AdminPlans";

const CODIGOS = { gestor: "GESTOR", empresa: "EMPRESA" } as const;

export async function generateMetadata({
  params,
}: PageProps<"/admin/planos/[plano]">) {
  const { plano } = await params;
  return {
    title: plano === "gestor" ? "Plano Gestor Público" : "Plano Empresa",
  };
}

export default async function Page({
  params,
}: PageProps<"/admin/planos/[plano]">) {
  const { plano } = await params;
  if (!(plano in CODIGOS)) notFound();
  return <AdminPlanDetail codigo={CODIGOS[plano as keyof typeof CODIGOS]} />;
}
