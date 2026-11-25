import { redirect } from "next/navigation";
import { Header } from "@/features/marketing/components/Header";
import { Footer } from "@/features/marketing/components/Footer";
import { RetornoPagamento } from "@/features/assinatura/components/Assinar";
import { getSession } from "@/features/auth/server/session";

export const metadata = { title: "Confirmando a assinatura", robots: { index: false } };

export default async function Page({
  searchParams,
}: PageProps<"/assinar/retorno">) {
  const user = await getSession();
  if (!user) redirect("/login?next=/assinar");
  const { assinatura, simulado } = await searchParams;
  const id = typeof assinatura === "string" ? assinatura : "";
  return (
    <>
      <Header solid user={user} />
      <main className="min-h-[70vh] bg-canvas text-ink">
        <div className="mx-auto flex max-w-[620px] flex-col px-5 pt-32 pb-20 md:px-8">
          <RetornoPagamento
            assinaturaId={id}
            simulado={simulado === "1"}
            plano={user.role === "empresa" ? "EMPRESA" : "GESTOR"}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
