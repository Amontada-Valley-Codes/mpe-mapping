"use client";

import { LogoutButton } from "@/components/layout/logout-button";
import { NotificationButton } from "@/components/layout/notification-button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

type AppHeaderProps = {
  titulo: string;
};

export function AppHeader({ titulo }: AppHeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-background px-4 md:px-6">
      <div className="flex items-center gap-3">
        <SidebarTrigger />

        <Separator orientation="vertical" className="h-4" />

        <h1 className="text-lg font-semibold">{titulo}</h1>
      </div>

      <div className="flex items-center gap-1">
        <ThemeToggle />
        <NotificationButton />
        <LogoutButton />
      </div>
    </header>
  );
}