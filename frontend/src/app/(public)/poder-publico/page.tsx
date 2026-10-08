import Link from "next/link";
import { Brand } from "@/shared/components/Brand";
import { PublicAnalytics } from "@/features/analytics/components/PublicAnalytics";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
export const metadata = { title: "Poder Público — panorama de contratações" };
export default async function Page() {
  const access = await getGestorAccess();
  return (
    <main className="min-h-screen bg-[#f7f9fc]">
      <header className="border-b bg-white">
        <div className="wrap flex h-23 items-center justify-between gap-4">
          <Brand />
          <span className="hidden text-xs tracking-widest text-slate-400 md:block">
            OBSERVATÓRIO · PODER PÚBLICO
          </span>
          <Link className="text-link" href="/login?perfil=gestor">
            Entrar como gestor ↗
          </Link>
        </div>
      </header>
      <div className="wrap py-7">
        <PublicAnalytics access={access} />
      </div>
      <footer className="wrap border-t py-7 text-xs text-slate-400">
        Atlas · Página pública de análises. O ambiente do Gestor Público é
        acessado com login.
      </footer>
    </main>
  );
}
