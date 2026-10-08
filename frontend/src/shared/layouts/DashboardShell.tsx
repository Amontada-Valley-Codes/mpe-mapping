import { SidebarInset, SidebarProvider } from "@/shared/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { SiteHeader } from "./site-header";
import { env } from "@/shared/config/env";
import type { SessionUser } from "@/shared/types/auth";
export function DashboardShell({
  user,
  onLogout,
  children,
}: {
  user: SessionUser;
  onLogout: () => Promise<void>;
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider
      style={{ "--sidebar-width": "248px" } as React.CSSProperties}
    >
      <AppSidebar user={user} />
      <SidebarInset className="min-w-0 h-svh overflow-y-auto bg-[#f7f9fc] pt-[68px]">
        {" "}
        <SiteHeader user={user} onLogout={onLogout} />
        {env.USE_MOCK_AUTH && (
          <div
            className={
              user.role === "gestor"
                ? "border-b border-slate-100 px-4 py-1 text-[10px] text-slate-400 md:px-8"
                : "border-b border-blue-100 bg-blue-50/60 px-4 py-2 text-[11px] text-blue-700 md:px-8"
            }
          >
            {user.role === "gestor"
              ? "Ambiente de teste · Dados analíticos reais"
              : "Acesso temporário de teste · Análises usam dados públicos reais. Os demais fluxos são demonstrativos e ficam neste navegador."}
          </div>
        )}
        <main
          id="conteudo"
          className={
            user.role === "gestor"
              ? "mx-auto w-full max-w-[1500px] p-4 py-5 md:px-8 md:py-5"
              : "mx-auto w-full max-w-[1500px] p-4 py-7 md:p-8"
          }
        >
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
