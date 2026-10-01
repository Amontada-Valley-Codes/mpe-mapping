import type { ReactNode } from "react";

import { RoleGate } from "@/features/auth/components/role-gate";
import { EmpresaSidebar } from "@/components/layout/empresa-sidebar";
import { AppHeader } from "@/components/layout/app-header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";

type EmpresaLayoutProps = {
  children: ReactNode;
  titulo: string;
};

const EMPRESA_ROLES = ["EMPRESA"] as const;

export function EmpresaLayout({
  children,
  titulo,
}: EmpresaLayoutProps) {
  return (
    <RoleGate allow={EMPRESA_ROLES}>
      <SidebarProvider>
        <EmpresaSidebar />

        <SidebarInset>
          <AppHeader titulo={titulo} />

          <main className="flex flex-1 flex-col gap-4 p-4 md:p-6">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </RoleGate>
  );
}