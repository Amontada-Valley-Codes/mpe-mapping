"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/shared/ui/sidebar";
export function NavMain({
  items,
}: {
  items: { title: string; url: string; icon?: React.ReactNode }[];
}) {
  const pathname = usePathname();
  return (
    <SidebarMenu className="gap-1">
      {items.map((item) => (
        <SidebarMenuItem key={item.url}>
          <SidebarMenuButton
            className="h-11 gap-3 rounded-sm px-3 text-slate-300 hover:bg-white/5 hover:text-white data-[active=true]:bg-blue-500/15 data-[active=true]:text-blue-300"
            isActive={pathname.startsWith(item.url)}
            render={
              <Link
                href={item.url}
                aria-current={
                  pathname.startsWith(item.url) ? "page" : undefined
                }
              />
            }
          >
            {item.icon}
            <span>{item.title}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}
