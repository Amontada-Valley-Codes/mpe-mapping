import "server-only";
import { env } from "@/shared/config/env";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/shared/config/routes";
import { authApi } from "@/features/auth/api/auth.api";
import type { Role, SessionUser } from "@/shared/types/auth";

export async function getToken() {
  return (
    (await cookies()).get(env.USE_MOCK_AUTH ? COOKIE_NAME : "access_token")
      ?.value ?? null
  );
}

// cache() evita chamar /auth/me várias vezes na mesma requisição
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const token = await getToken();
  if (!token) return null;
  try {
    return await authApi.me(token);
  } catch {
    return null;
  }
});

export async function requireRole(roles: Role[]) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) redirect("/403");
  return user;
}
