import { SidebarInset, SidebarProvider } from "@/shared/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { AppTopBar } from "./AppTopBar";
import { ScrollReset } from "./ScrollReset";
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
      style={{ "--sidebar-width": "288px" } as React.CSSProperties}
    >
      <AppSidebar user={user} />
      <SidebarInset className="h-svh min-w-0 overflow-y-auto bg-canvas">
        <ScrollReset />
        <AppTopBar user={user} onLogout={onLogout} />
        {env.USE_MOCK_AUTH && (
          <div className="no-print border-b border-line bg-tint px-4 py-2 text-sm text-ink md:px-10">
            {user.role === "gestor"
              ? "Ambiente de teste · Dados analíticos reais"
              : user.role === "admin"
                ? "Ambiente de teste · Cadastros e cobranças de exemplo. Serviços e base de dados são reais."
                : "Ambiente de teste · Dados de exemplo, salvos só neste navegador"}
          </div>
        )}
        <main
          id="conteudo"
          className="mx-auto w-full max-w-[1600px] px-4 py-6 md:px-10 md:py-8"
        >
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
