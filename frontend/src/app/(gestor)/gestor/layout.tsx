import { GestorFiltersProvider } from "@/features/analytics/components/GestorFiltersContext";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { PremiumNotice } from "@/features/billing/components/PremiumPrompt";
import { requireRole } from "@/features/auth/server/session";
import { logoutAction } from "@/features/auth/server/actions";
import { DashboardShell } from "@/shared/layouts/DashboardShell";
import { getMunicipalities } from "@/features/analytics/api/live";
import { sameName } from "@/features/analytics/gestor-contracts";
import type { SessionUser } from "@/shared/types/auth";

/**
 * Município do cadastro (de quem começou pela conta grátis), que continua
 * como o principal do Gestor. Sem o código, procura pelo nome.
 */
async function municipioPrincipal(user: SessionUser) {
  if (user.municipioCodigo) return user.municipioCodigo;
  if (!user.municipioNome) return undefined;
  const list = await getMunicipalities().catch(() => null);
  return list?.ok
    ? list.data.data.elements.find((m) =>
        sameName(m.nome_municipio, user.municipioNome),
      )?.codigo_municipio
    : undefined;
}

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["gestor"]);
  const access = await getGestorAccess();
  return (
    <DashboardShell user={user} onLogout={logoutAction}>
      {access.premium ? (
        <GestorFiltersProvider municipioPrincipal={await municipioPrincipal(user)}>
          {children}
        </GestorFiltersProvider>
      ) : (
        <PremiumNotice />
      )}
    </DashboardShell>
  );
}
