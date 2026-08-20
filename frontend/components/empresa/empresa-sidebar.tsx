"use client";

import * as React from "react";
import Image from "next/image";

import { Building2Icon, FileTextIcon, LayoutDashboardIcon } from "lucide-react";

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
        <NavUser user={user} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
