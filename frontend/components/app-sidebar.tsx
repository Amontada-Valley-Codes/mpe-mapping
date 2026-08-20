"use client";

import * as React from "react";
import Image from "next/image";

import {
  Building2Icon,
  ChartNoAxesCombinedIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  MapPinnedIcon,
} from "lucide-react";

import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";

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

const data = {
  user: {
    name: "Analista Atlas",
    email: "Atlas CE",
    avatar: "",
  },

  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: <LayoutDashboardIcon />,
    },
    {
      title: "Empresas",
      url: "/empresas",
      icon: <Building2Icon />,
    },
    {
      title: "Mapa",
      url: "/mapa",
      icon: <MapPinnedIcon />,
    },
    {
      title: "Análises",
      url: "/analises",
      icon: <ChartNoAxesCombinedIcon />,
    },
    {
      title: "Editais",
      url: "/editais",
      icon: <FileTextIcon />,
    },
    {
      title: "Relatórios",
      url: "/relatorios",
      icon: <FileTextIcon />,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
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

      <SidebarFooter>
        <NavUser user={data.user} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
