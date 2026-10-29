import { notFound } from "next/navigation";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { PremiumNotice } from "@/features/billing/components/PremiumPrompt";
import { NatureDetail } from "@/features/analytics/components/gestor/NatureDetail";
import { isElemento, nomeElemento } from "@/features/analytics/natureza";

export async function generateMetadata({
  params,
}: PageProps<"/gestor/natureza/[codigo]">) {
  const { codigo } = await params;
  return { title: nomeElemento(codigo) ?? "Natureza das despesas" };
}

export default async function Page({
  params,
}: PageProps<"/gestor/natureza/[codigo]">) {
  const { codigo } = await params;
  if (!isElemento(codigo)) notFound();
  const access = await getGestorAccess();
  return access.premium ? <NatureDetail codigo={codigo} /> : <PremiumNotice />;
}
