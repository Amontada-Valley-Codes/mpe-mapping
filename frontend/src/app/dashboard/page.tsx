import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/server/session";
import { ROLE_HOME } from "@/shared/config/routes";
export default async function Page() {
  const user = await getSession();
  redirect(user ? ROLE_HOME[user.role] : "/login");
}
