"use client";

import * as React from "react";

import {
  Building2Icon,
  FileTextIcon,
  LayoutDashboardIcon,
  StoreIcon,
} from "lucide-react";

import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";

import { empresaLogadaMock } from "@/mocks/empresa-logada.mock";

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
  navMain: [
    {
      title: "Dashboard",
      url: "/empresa/dashboard",
      icon: <LayoutDashboardIcon />,
    },
    {
      title: "Minha empresa",
      url: "/empresa/perfil",
      icon: <Building2Icon />,
    },
    {
      title: "Oportunidades",
      url: "/empresa/oportunidades",
      icon: <FileTextIcon />,
    },
  ],
};

export function EmpresaSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  const empresa = empresaLogadaMock;

  const user = {
    name: empresa.nomeFantasia,
    email: `${empresa.porte} • ${empresa.municipio}`,
    avatar: "",
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="cursor-default hover:bg-transparent"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <StoreIcon className="size-4" />
              </div>

              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">
                  {empresa.nomeFantasia}
                </span>

                <span className="truncate text-xs text-muted-foreground">
                  Área do empreendedor
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={data.navMain} />
      </SidebarContent>

      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}