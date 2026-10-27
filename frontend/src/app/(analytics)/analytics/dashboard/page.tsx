import { redirect } from "next/navigation";
import { requireRole } from "@/features/auth/server/session";
export default async function Page() {
  const user = await requireRole(["gestor", "admin"]);
  redirect(user.role === "admin" ? "/admin/dashboard" : "/gestor/dashboard");
}
