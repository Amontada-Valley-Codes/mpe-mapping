"use client";

import * as React from "react";
import {
  Building2Icon,
  ChartNoAxesCombinedIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  MapPinnedIcon,
  Settings2Icon,
  StoreIcon,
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
    name: "Analista Sebrae",
    email: "Sebrae CE",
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
      url: "#",
      icon: <MapPinnedIcon />,
      disabled: true,
    },
    {
      title: "Análises",
      url: "#",
      icon: <ChartNoAxesCombinedIcon />,
      disabled: true,
    },
    {
      title: "Editais",
      url: "#",
      icon: <FileTextIcon />,
      disabled: true,
    },
    {
      title: "Relatórios",
      url: "#",
      icon: <FileTextIcon />,
      disabled: true,
    },
    {
      title: "Configurações",
      url: "#",
      icon: <Settings2Icon />,
      disabled: true,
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
              className="cursor-default hover:bg-transparent"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <StoreIcon className="size-4" />
              </div>

              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">SEBRAE</span>

                <span className="truncate text-xs text-muted-foreground">
                  Mapeamento de MPEs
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
        <NavUser user={data.user} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
