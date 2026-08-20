import type { ReactNode } from "react";

import { EmpresaSidebar } from "@/components/empresa/empresa-sidebar";
import { AppHeader } from "@/components/layout/app-header";

import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";

type EmpresaLayoutProps = {
  children: ReactNode;
  titulo: string;
};

export function EmpresaLayout({
  children,
  titulo,
}: EmpresaLayoutProps) {
  return (
    <SidebarProvider>
      <EmpresaSidebar />

      <SidebarInset>
        <AppHeader titulo={titulo} />

        <main className="flex flex-1 flex-col gap-4 p-4 md:p-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}