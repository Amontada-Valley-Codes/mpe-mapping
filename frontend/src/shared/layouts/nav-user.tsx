"use client";
import { useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  UserRound,
  FileText,
  CreditCard,
  Settings,
  LogOut,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import type { SessionUser } from "@/shared/types/auth";
export function NavUser({
  user,
  onLogout,
}: {
  user: SessionUser;
  onLogout: () => Promise<void>;
}) {
  const client = useQueryClient();
  const [pending, startTransition] = useTransition();
  const links =
    user.role === "empresa"
      ? [
          { label: "Perfil da empresa", path: "perfil", icon: UserRound },
          { label: "Documentos", path: "documentos", icon: FileText },
          { label: "Assinatura", path: "assinatura", icon: CreditCard },
        ]
      : [];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-3 rounded p-1 focus-visible:outline-2 focus-visible:outline-blue-600">
        <span className="flex size-8 items-center justify-center rounded bg-blue-50 text-xs font-semibold text-blue-700">
          {user.nome
            .split(" ")
            .filter((n) => n !== "·")
            .map((n) => n[0])
            .slice(0, 2)
            .join("")}
        </span>
        <span className="hidden text-sm sm:inline">{user.nome}</span>
        <ChevronDown size={13} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <div className="px-3 py-2 text-xs text-slate-500">{user.email}</div>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {links.map((item) => (
            <DropdownMenuItem
              key={item.path}
              render={<Link href={`/${user.role}/${item.path}`} />}
            >
              <item.icon size={15} />
              {item.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem
            render={<Link href={`/${user.role}/configuracoes`} />}
          >
            <Settings size={15} />
            Configurações
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              try {
                client.clear();
                await onLogout();
              } catch (error) {
                unstable_rethrow(error);
                toast.error(
                  "Não foi possível encerrar a sessão. Tente novamente.",
                );
              }
            });
          }}
        >
          <LogOut size={15} />
          Sair da conta
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
