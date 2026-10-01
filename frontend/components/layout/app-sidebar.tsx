"use client";

import {
  ChartNoAxesCombinedIcon,
  ClipboardCheckIcon,
  FileBarChart2Icon,
  LayoutDashboardIcon,
  MapIcon,
  ShieldCheckIcon,
} from "lucide-react";
import Image from "next/image";
import * as React from "react";

import { NavMain } from "@/components/layout/nav-main";
// import { NavUser } from "@/components/layout/nav-user";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

const ITENS_ADMIN = [
  {
    title: "Visão geral",
    url: "/admin",
    icon: <ShieldCheckIcon />,
  },
  {
    title: "Fila de análise",
    url: "/admin/fila-analise",
    icon: <ClipboardCheckIcon />,
  },
  {
    title: "Empresas",
    url: "/admin/empresas",
    icon: <LayoutDashboardIcon />,
  },
  {
    title: "Mapa",
    url: "/admin/mapa",
    icon: <MapIcon />,
  },
  {
    title: "Relatórios",
    url: "/admin/relatorios",
    icon: <FileBarChart2Icon />,
  },
  {
    title: "Análises administrativas",
    url: "/admin/analises",
    icon: <ChartNoAxesCombinedIcon />,
  },
];

export function AppSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="flex justify-center hover:bg-transparent"
            >
              <Image
                src="/fundoescuro.svg"
                alt="ATLAS"
                width={120}
                height={32}
                className="h-8 w-auto"
                priority
              />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={ITENS_ADMIN} label="Administração" />
      </SidebarContent>

      <SidebarFooter>
        {/* <NavUser /> */}
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}