"use client";

import {
  BadgeCheckIcon,
  BellIcon,
  ChevronsUpDownIcon,
  Loader2Icon,
  LogInIcon,
  LogOutIcon,
  Settings2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/features/auth/context/auth-context";

type NavUserProps = {
  perfilUrl?: string;
  configuracoesUrl?: string;
};

export function NavUser({
  perfilUrl = "/configuracoes",
  configuracoesUrl = "/configuracoes",
}: NavUserProps) {
  const router = useRouter();
  const { isMobile } = useSidebar();
  const { user, logout } = useAuth();
  const [saindo, setSaindo] = useState(false);

  if (!user) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" render={<Link href="/login" />}>
            <LogInIcon className="size-4" />

            <span>Área do assinante</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  const iniciais = user.nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((nome) => nome[0])
    .join("")
    .toUpperCase();

  async function sair() {
    if (saindo) {
      return;
    }

    setSaindo(true);

    try {
      await logout();
    } finally {
      router.replace("/login");
      router.refresh();
      setSaindo(false);
    }
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />
            }
          >
            <Avatar>
              <AvatarFallback>{iniciais}</AvatarFallback>
            </Avatar>

            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.nome}</span>

              <span className="truncate text-xs text-muted-foreground">
                {user.email}
              </span>
            </div>

            <ChevronsUpDownIcon className="ml-auto size-4" />
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="min-w-56"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            {/* <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-2 py-2 text-left text-sm">
                  <Avatar>
                    <AvatarFallback>{iniciais}</AvatarFallback>
                  </Avatar>

                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.nome}</span>

                    <span className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup> */}

            <DropdownMenuSeparator />

            {/* <DropdownMenuGroup>
              <DropdownMenuItem render={<Link href={perfilUrl} />}>
                <BadgeCheckIcon />
                Meu perfil
              </DropdownMenuItem>

              <DropdownMenuItem render={<Link href={configuracoesUrl} />}>
                <Settings2Icon />
                Configurações
              </DropdownMenuItem>

              <DropdownMenuItem>
                <BellIcon />
                Notificações
              </DropdownMenuItem>
            </DropdownMenuGroup> */}

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem disabled={saindo} onClick={() => void sair()}>
                {saindo ? (
                  <Loader2Icon className="animate-spin" />
                ) : (
                  <LogOutIcon />
                )}

                {saindo ? "Saindo..." : "Sair"}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
