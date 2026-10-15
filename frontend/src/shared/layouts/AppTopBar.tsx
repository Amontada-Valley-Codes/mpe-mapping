"use client";
import { useTransition } from "react";
import Link from "next/link";
import { usePathname, unstable_rethrow } from "next/navigation";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import { useSidebar } from "@/shared/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import {
  ACCOUNT_MENU,
  NAV,
  ROLE_LABEL,
  pageTitle,
} from "@/shared/config/navigation";
import type { SessionUser } from "@/shared/types/auth";

function initials(nome: string) {
  const parts = nome.split(/[^\p{L}]+/u).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "A";
}

// Barra superior: onde a pessoa está (Perfil › Tela) e, à direita, o menu
// do perfil com conta e saída. No celular, também abre o menu lateral.
export function AppTopBar({
  user,
  onLogout,
}: {
  user: SessionUser;
  onLogout: () => Promise<void>;
}) {
  const pathname = usePathname();
  const { toggleSidebar } = useSidebar();
  const client = useQueryClient();
  const [pending, startTransition] = useTransition();
  const title = pageTitle(user.role, pathname);
  const home = NAV[user.role][0]?.href ?? `/${user.role}`;

  const logout = () =>
    startTransition(async () => {
      try {
        client.clear();
        await onLogout();
      } catch (error) {
        unstable_rethrow(error);
        toast.error("Não foi possível encerrar a sessão. Tente novamente.");
      }
    });

  return (
    <header className="no-print sticky top-0 z-40 flex min-h-16 items-center gap-3 border-b border-line bg-white px-4 md:px-10">
      <div className="md:hidden">
        <button
          type="button"
          onClick={toggleSidebar}
          className="ds-btn ds-btn-outline"
          aria-label="Abrir menu"
        >
          <Menu size={20} aria-hidden />
        </button>
      </div>

      <nav aria-label="Você está em" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-2 text-[15px]">
          <li className="hidden shrink-0 sm:block">
            <Link
              href={home}
              className="text-muted-foreground hover:text-ink hover:underline"
            >
              {ROLE_LABEL[user.role]}
            </Link>
          </li>
          {title && (
            <>
              <li aria-hidden className="hidden text-muted-foreground sm:block">
                ›
              </li>
              <li className="truncate font-bold text-ink" aria-current="page">
                {title}
              </li>
            </>
          )}
        </ol>
      </nav>

      <DropdownMenu>
        <DropdownMenuTrigger
          className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-[10px] px-2 text-left hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          aria-label={`Menu do perfil de ${user.nome}`}
        >
          <span
            aria-hidden
            className="grid size-9 place-items-center rounded-full bg-ink text-sm font-bold text-white"
          >
            {initials(user.nome)}
          </span>
          <span className="hidden max-w-[200px] md:block">
            <span className="block truncate text-[15px] font-semibold text-ink">
              {user.nome}
            </span>
            <span className="block text-sm text-muted-foreground">
              {ROLE_LABEL[user.role]}
            </span>
          </span>
          <ChevronDown
            size={18}
            aria-hidden
            className="text-muted-foreground"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="min-w-64 p-1.5"
        >
          <div className="px-3 pt-2 pb-2.5">
            <p className="text-[15px] font-semibold break-words text-ink">
              {user.nome}
            </p>
            <p className="text-sm break-all text-muted-foreground">
              {user.email}
            </p>
          </div>
          <DropdownMenuSeparator />
          {ACCOUNT_MENU[user.role].length > 0 && (
            <>
              <DropdownMenuGroup>
                {ACCOUNT_MENU[user.role].map((item) => (
                  <DropdownMenuItem
                    key={item.href}
                    className="min-h-11 px-3 text-[15px]"
                    render={<Link href={item.href} />}
                  >
                    {item.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            variant="destructive"
            className="min-h-11 px-3 text-[15px]"
            disabled={pending}
            onClick={logout}
          >
            <LogOut size={18} aria-hidden />
            {pending ? "Saindo…" : "Sair da conta"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
