"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/shared/ui/sidebar";
export function NavMain({
  items,
}: {
  items: {
    title: string;
    url: string;
    icon?: React.ReactNode;
    badge?: number;
    /** Como ler o número em voz alta: [singular, plural]. */
    badgeLabel?: [string, string];
  }[];
}) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <SidebarMenu className="gap-1">
      {items.map((item) => {
        const active = pathname.startsWith(item.url);
        return (
          <SidebarMenuItem key={item.url}>
            <SidebarMenuButton
              className="h-auto min-h-12 gap-3 rounded-[10px] px-3.5 py-2.5 text-[15px] leading-tight font-medium text-[#cfdae4] hover:bg-white/10 hover:text-white active:bg-white/15 active:text-white data-active:bg-white/[0.12] data-active:font-bold data-active:text-white data-active:hover:bg-white/[0.12] data-active:hover:text-white [&_svg]:size-5 [&>span:last-child]:whitespace-normal"
              isActive={active}
              render={
                <Link
                  href={item.url}
                  aria-current={active ? "page" : undefined}
                  onClick={() => {
                    if (isMobile) setOpenMobile(false);
                  }}
                />
              }
            >
              {item.icon}
              <span className="flex-1">{item.title}</span>
              {!!item.badge && (
                <span className="ml-auto grid min-w-7 place-items-center rounded-full bg-white/15 px-2 py-0.5 text-sm font-bold text-white tabular-nums">
                  {item.badge}
                  <span className="sr-only">
                    {" "}
                    {
                      (item.badgeLabel ?? ["oportunidade", "oportunidades"])[
                        item.badge === 1 ? 0 : 1
                      ]
                    }
                  </span>
                </span>
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}
