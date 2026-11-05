import { Registration } from "@/features/registration/components/Registration";

export const metadata = { title: "Criar conta grátis" };

export default async function Page({
  searchParams,
}: PageProps<"/cadastro/gratis">) {
  const { plano } = await searchParams;
  return <Registration initialRole={plano === "gestor" ? "gestor" : "gratis"} />;
}
