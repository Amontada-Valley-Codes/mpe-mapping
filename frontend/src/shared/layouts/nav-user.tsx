"use client";
import { useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Settings, LogOut } from "lucide-react";
import type { SessionUser } from "@/shared/types/auth";
const item =
  "flex min-h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[15px] text-white hover:bg-white/15 disabled:opacity-60";
// Rodapé da barra lateral: quem está conectado, conta e saída sempre visíveis.
export function NavUser({
  user,
  onLogout,
}: {
  user: SessionUser;
  onLogout: () => Promise<void>;
}) {
  const client = useQueryClient();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-1">
      <div className="px-3 pb-2">
        <p className="text-[15px] font-semibold break-words text-white">{user.nome}</p>
        <p className="text-sm break-all text-[#a9c1d3]">{user.email}</p>
      </div>
      <Link href={`/${user.role}/configuracoes`} className={item}>
        <Settings size={18} aria-hidden />
        Minha conta
      </Link>
      <button
        type="button"
        className={item}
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
        <LogOut size={18} aria-hidden />
        {pending ? "Saindo…" : "Sair da conta"}
      </button>
    </div>
  );
}
