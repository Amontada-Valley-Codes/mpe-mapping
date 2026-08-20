import type { ReactNode } from "react";

import { AppSidebar } from "@/components/app-sidebar";
import { AppHeader } from "@/components/layout/app-header";

import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";

type AppLayoutProps = {
  children: ReactNode;
  titulo: string;
};

export function AppLayout({
  children,
  titulo,
}: AppLayoutProps) {
  return (
    <SidebarProvider>
      <AppSidebar />

      <SidebarInset>
        <AppHeader titulo={titulo} />

        <main className="flex flex-1 flex-col bg-muted/30 p-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}