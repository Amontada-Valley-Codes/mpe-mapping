"use client";

import {
  Building2Icon,
  ChartNoAxesCombinedIcon,
  FileTextIcon,
  LayoutDashboardIcon,
} from "lucide-react";
import Image from "next/image";
import * as React from "react";

import { NavMain } from "@/components/layout/nav-main";

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

const data = {
  navMain: [
    {
      title: "Dashboard",
      url: "/empresa/dashboard",
      icon: <LayoutDashboardIcon />,
    },
    {
      title: "Oportunidades",
      url: "/empresa/oportunidades",
      icon: <FileTextIcon />,
    },
    {
      title: "Modo Analítico",
      url: "/empresa/analises",
      icon: <ChartNoAxesCombinedIcon />,
    },
    {
      title: "Minha empresa",
      url: "/empresa/perfil",
      icon: <Building2Icon />,
    },
  ],
};

export function EmpresaSidebar({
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
        <NavMain items={data.navMain} />
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}