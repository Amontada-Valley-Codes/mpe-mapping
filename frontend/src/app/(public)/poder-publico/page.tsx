import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Header } from "@/features/marketing/components/Header";
import { Footer } from "@/features/marketing/components/Footer";
import { PublicAnalytics } from "@/features/analytics/components/PublicAnalytics";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { getSession } from "@/features/auth/server/session";
export const metadata = { title: "Painel do município" };
export default async function Page() {
  // O proxy já barra quem não tem cookie; aqui confirmamos a sessão de fato.
  const user = await getSession();
  if (!user) redirect("/login?next=/poder-publico");
  const access = await getGestorAccess();
  // Gestor com assinatura ativa e admin veem todos os municípios; os demais
  // (conta grátis) ficam presos ao município do cadastro.
  const locked =
    access.premium || user.role === "admin"
      ? undefined
      : { code: user.municipioCodigo, name: user.municipioNome };
  return (
    <>
      <Header solid user={user} />
      <main className="min-h-screen bg-canvas text-ink">
        {/* O header é fixo: o topo reserva a altura dele */}
        <div className="ds-wrap pt-28 pb-10 lg:pt-32 lg:pb-12">
          <Suspense>
            <PublicAnalytics
              access={access}
              locked={locked}
            />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
