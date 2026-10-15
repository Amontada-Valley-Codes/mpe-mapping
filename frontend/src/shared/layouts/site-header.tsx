"use client";
import { Menu } from "lucide-react";
import { useSidebar } from "@/shared/ui/sidebar";
import { Brand } from "@/shared/components/Brand";
// Barra superior só no celular: no computador o menu lateral fica sempre visível.
export function SiteHeader() {
  const { toggleSidebar } = useSidebar();
  return (
    <header className="fixed top-0 right-0 left-0 z-50 flex h-[60px] items-center justify-between gap-4 border-b border-border bg-white px-4 md:hidden">
      <Brand className="h-7" />
      <button
        type="button"
        onClick={toggleSidebar}
        className="ds-btn ds-btn-outline"
      >
        <Menu size={18} aria-hidden />
        Menu
      </button>
    </header>
  );
}
