import { requireRole } from "@/features/auth/server/session";
import { GestorProfile } from "@/features/billing/components/GestorAccount";
export const metadata = { title: "Perfil e preferências" };
export default async function Page() {
  const user = await requireRole(["gestor"]);
  return <GestorProfile user={user} />;
}
