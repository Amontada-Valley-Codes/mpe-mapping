import type { ReactNode } from "react";

import { AppSidebar } from "@/components/app-sidebar";
import { RoleGate } from "@/features/auth/components/role-gate";
import { AppHeader } from "@/components/layout/app-header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";

type AppLayoutProps = {
  children: ReactNode;
  titulo: string;
};

const APP_ROLES = ["ADMIN", "GESTOR"] as const;

export function AppLayout({
  children,
  titulo,
}: AppLayoutProps) {
  return (
    <RoleGate allow={APP_ROLES}>
      <SidebarProvider>
        <AppSidebar />

        <SidebarInset>
          <AppHeader titulo={titulo} />

          <main className="flex flex-1 flex-col bg-muted/30 p-6">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </RoleGate>
  );
}