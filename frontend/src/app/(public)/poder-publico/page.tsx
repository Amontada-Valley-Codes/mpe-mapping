import { Suspense } from "react";
import { Header } from "@/features/marketing/components/Header";
import { Footer } from "@/features/marketing/components/Footer";
import { PublicAnalytics } from "@/features/analytics/components/PublicAnalytics";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
export const metadata = { title: "Poder Público — panorama de contratações" };
export default async function Page() {
  const access = await getGestorAccess();
  return (
    <>
      <Header solid />
      <main className="min-h-screen bg-canvas text-ink">
        {/* O header é fixo: o topo reserva a altura dele */}
        <div className="ds-wrap pt-28 pb-10 lg:pt-32 lg:pb-12">
          <Suspense>
            <PublicAnalytics access={access} />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
