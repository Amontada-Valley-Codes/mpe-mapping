"use client";
import { usePathname } from "next/navigation";
import { SidebarTrigger } from "@/shared/ui/sidebar";
import { NAV, ROLE_LABEL } from "@/shared/config/navigation";
import { NavUser } from "./nav-user";
import type { SessionUser } from "@/shared/types/auth";
export function SiteHeader({
  user,
  onLogout,
}: {
  user: SessionUser;
  onLogout: () => Promise<void>;
}) {
  const pathname = usePathname();
  const current = NAV[user.role].find((item) => pathname.startsWith(item.href));
  return (
    <header className="fixed top-0 right-0 left-0 z-50 flex h-[68px] items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 md:left-[var(--sidebar-width)] md:px-8">
      {" "}
      <div className="flex items-center gap-3">
        <SidebarTrigger />
        <span className="hidden text-xs text-slate-400 sm:block">
          {ROLE_LABEL[user.role]} <span className="mx-3">/</span>
          <span className="text-slate-700">
            {current?.label ?? "Minha conta"}
          </span>
        </span>
      </div>
      <NavUser user={user} onLogout={onLogout} />
    </header>
  );
}
