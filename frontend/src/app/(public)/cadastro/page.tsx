import { Registration } from "@/features/registration/components/Registration";
export const metadata = { title: "Cadastro de Gestor Público e Empresa" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ perfil?: string }>;
}) {
  const { perfil } = await searchParams;
  return (
    <Registration initialRole={perfil === "empresa" ? "empresa" : "gestor"} />
  );
}
