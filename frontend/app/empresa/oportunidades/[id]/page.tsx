import { notFound } from "next/navigation";

import { EditalDetails } from "@/features/opportunities/components/edital-details";
import { editaisMock } from "@/features/opportunities/mocks/editais.mock";

type EditalDetailsPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditalDetailsPage({
  params,
}: EditalDetailsPageProps) {
  const { id } = await params;

  const edital = editaisMock.find(
    (item) => String(item.id) === id,
  );

  if (!edital) {
    notFound();
  }

  return <EditalDetails edital={edital} />;
}