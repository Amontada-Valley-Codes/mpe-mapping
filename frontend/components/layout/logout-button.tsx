"use client";

import { Loader2Icon, LogOutIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/context/auth-context";

export function LogoutButton() {
  const router = useRouter();
  const { logout } = useAuth();
  const [saindo, setSaindo] = useState(false);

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
    <Button
      variant="ghost"
      size="icon"
      onClick={() => void sair()}
      disabled={saindo}
      title="Sair"
    >
      {saindo ? (
        <Loader2Icon className="size-4 animate-spin" />
      ) : (
        <LogOutIcon className="size-4" />
      )}

      <span className="sr-only">Sair</span>
    </Button>
  );
}