"use client";

import {
  Building2Icon,
  FileTextIcon,
  LayoutDashboardIcon,
} from "lucide-react";
import Image from "next/image";
import * as React from "react";

import { NavMain } from "@/components/layout/nav-main";
import { NavUser } from "@/components/layout/nav-user";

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
        <NavUser
          perfilUrl="/empresa/perfil"
          configuracoesUrl="/empresa/perfil"
        />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}