import { Registration } from "@/features/registration/components/Registration";

export const metadata = { title: "Criar conta" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ perfil?: string }>;
}) {
  const { perfil } = await searchParams;
  return (
    <Registration
      initialRole={
        perfil === "empresa" ? "empresa" : perfil === "gestor" ? "gestor" : "gratis"
      }
    />
  );
}
