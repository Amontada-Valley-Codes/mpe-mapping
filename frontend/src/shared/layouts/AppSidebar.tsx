"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Search,
  Bookmark,
  ChartNoAxesCombined,
  MapPin,
  Map as MapIcon,
  Building2,
  ClipboardCheck,
  Users,
  CreditCard,
  Layers,
  Scale,
  LifeBuoy,
  Tag,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/shared/ui/sidebar";
import { NAV, NAV_FOOTER, ROLE_LABEL } from "@/shared/config/navigation";
import { Brand } from "@/shared/components/Brand";
import { NavMain } from "./nav-main";
import { useDemoStore } from "@/features/empresa/store";
import { useAdminData } from "@/features/admin/store";
import { env } from "@/shared/config/env";
import type { SessionUser } from "@/shared/types/auth";
const icons = {
  home: LayoutDashboard,
  search: Search,
  bookmark: Bookmark,
  chart: ChartNoAxesCombined,
  map: MapPin,
  mapa: MapIcon,
  building: Building2,
  review: ClipboardCheck,
  users: Users,
  credit: CreditCard,
  layers: Layers,
  compare: Scale,
  help: LifeBuoy,
  tag: Tag,
};
// Menu lateral: só o que é aba. Perfil, assinatura e saída ficam no menu do
// perfil, no canto superior direito.
export function AppSidebar({ user }: { user: SessionUser }) {
  const footer = NAV_FOOTER[user.role] ?? [];
  const pathname = usePathname();
  // Quantas oportunidades a empresa acompanha (no teste, ficam no navegador).
  const followed = useDemoStore((s) => s.saved.length);
  // Cadastros esperando revisão (no teste, também ficam no navegador).
  const reviews = useAdminData().fila.length;
  return (
    <Sidebar>
      <SidebarHeader className="px-4 pt-6 pb-2">
        <div className="px-3">
          <Brand dark className="h-8" />
        </div>
      </SidebarHeader>
      <SidebarContent className="gap-0 px-4 py-4">
        <nav aria-label={`Menu do ${ROLE_LABEL[user.role]}`}>
          <NavMain
            items={NAV[user.role].map((item) => {
              const Icon = icons[item.icon];
              return {
                title: item.label,
                url: item.href,
                icon: <Icon />,
                badge: !env.USE_MOCK_AUTH
                  ? undefined
                  : item.href === "/empresa/acompanhadas"
                    ? followed
                    : item.href === "/admin/revisoes"
                      ? reviews
                      : undefined,
                badgeLabel:
                  item.href === "/admin/revisoes"
                    ? (["cadastro para revisar", "cadastros para revisar"] as [
                        string,
                        string,
                      ])
                    : undefined,
              };
            })}
          />
        </nav>
      </SidebarContent>
      <SidebarFooter className="gap-1 px-4 pt-2 pb-6">
        {footer.map((item) => {
          const Icon = icons[item.icon];
          return (
            // Mesmo desenho dos itens de cima: ícone de 20px e o texto ao lado.
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname.startsWith(item.href) ? "page" : undefined}
              className="flex min-h-12 items-center gap-3 rounded-lg px-3.5 text-[15px] font-medium text-[#cfdae4] hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/[0.12] aria-[current=page]:font-bold aria-[current=page]:text-white"
            >
              <Icon size={20} aria-hidden className="shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </SidebarFooter>
    </Sidebar>
  );
}
