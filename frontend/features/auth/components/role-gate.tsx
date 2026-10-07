"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/features/auth/context/auth-context";
import type {
  AuthRole,
  AuthStatus,
} from "@/features/auth/types/auth";

const ACTIVE_STATUSES = ["ATIVO"] as const;

type RoleGateProps = {
  allow: readonly AuthRole[];
  allowStatuses?: readonly AuthStatus[];
  children: React.ReactNode;
};

export function RoleGate({
  allow,
  allowStatuses = ACTIVE_STATUSES,
  children,
}: RoleGateProps) {
  const router = useRouter();
  const { user, loading } = useAuth();

  const hasPermission =
    user !== null &&
    allow.includes(user.perfil) &&
    allowStatuses.includes(user.status);

  useEffect(() => {
    if (loading) {
      return;
    }

    if (!user) {
      router.replace("/login");
      return;
    }

    const roleAllowed = allow.includes(user.perfil);
    const statusAllowed = allowStatuses.includes(user.status);

    if (!roleAllowed || !statusAllowed) {
      router.replace("/acesso-negado");
    }
  }, [allow, allowStatuses, loading, router, user]);

  if (loading || !hasPermission) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div
          className="flex items-center gap-2 text-sm text-muted-foreground"
          aria-live="polite"
        >
          <Loader2 className="size-4 animate-spin" />
          Verificando acesso...
        </div>
      </main>
    );
  }

  return children;
}