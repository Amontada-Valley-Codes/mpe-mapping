import { requireRole } from "@/features/auth/server/session";
import { AdminUsers } from "@/features/admin/components/AdminUsers";
export const metadata = { title: "Usuários" };

export default async function Page() {
  const user = await requireRole(["admin"]);
  return <AdminUsers me={{ nome: user.nome, email: user.email }} />;
}
