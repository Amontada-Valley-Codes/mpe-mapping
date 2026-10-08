"use client";
import Link from "next/link";
import {
  LayoutDashboard,
  Search,
  Bookmark,
  ChartNoAxesCombined,
  MapPin,
  Building2,
  ClipboardCheck,
  Users,
  CreditCard,
  ArrowUpRight,
  CircleHelp,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
} from "@/shared/ui/sidebar";
import { NAV, ROLE_LABEL } from "@/shared/config/navigation";
import { Brand } from "@/shared/components/Brand";
import { NavMain } from "./nav-main";
import type { SessionUser } from "@/shared/types/auth";
const icons = {
  home: LayoutDashboard,
  search: Search,
  bookmark: Bookmark,
  chart: ChartNoAxesCombined,
  map: MapPin,
  building: Building2,
  review: ClipboardCheck,
  users: Users,
  credit: CreditCard,
};
export function AppSidebar({ user }: { user: SessionUser }) {
  return (
    <Sidebar className="atlas-sidebar">
      <SidebarHeader className="gap-7 px-6 py-7">
        <Brand dark />
        <div className="border-t border-white/10 pt-5">
          <p className="text-[10px] tracking-[.16em] text-slate-400">
            SEU AMBIENTE
          </p>
          <p className="mt-2 text-sm font-medium text-white">
            {ROLE_LABEL[user.role]}
          </p>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="px-3">
          <p className="mb-3 px-3 text-[10px] tracking-widest text-slate-400">
            PRINCIPAL
          </p>
          <NavMain
            items={NAV[user.role].map((item) => {
              const Icon = icons[item.icon];
              return {
                title: item.label,
                url: item.href,
                icon: <Icon size={18} />,
              };
            })}
          />
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-5">
        {user.role === "empresa" && (
          <div className="mb-4 border border-white/10 bg-white/5 p-4">
            <span className="text-[10px] tracking-widest text-blue-300">
              EXPLORE NOVOS CAMINHOS
            </span>
            <p className="my-3 text-sm leading-6 text-slate-300">
              Seu próximo contrato pode estar aqui.
            </p>
            <Link
              className="flex items-center justify-between text-xs text-white"
              href="/empresa/oportunidades"
            >
              Ver oportunidades
              <ArrowUpRight size={15} />
            </Link>
          </div>
        )}
        <Link
          href={`/${user.role}/configuracoes`}
          className="flex gap-2 py-2 text-xs text-slate-400"
        >
          <CircleHelp size={16} />
          Preferências e conta
        </Link>
        <span className="border-t border-white/10 pt-4 text-[10px] text-slate-500">
          ATLAS · INTELIGÊNCIA PARA IR ALÉM
        </span>
      </SidebarFooter>
    </Sidebar>
  );
}
