import { OpportunityDetail } from "@/features/oportunidades/components/OpportunityDetail";
export const metadata = { title: "Detalhe da oportunidade" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OpportunityDetail id={id} />;
}
