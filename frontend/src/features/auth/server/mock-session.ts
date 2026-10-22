import "server-only";
import { cookies } from "next/headers";
import { env } from "@/shared/config/env";
import { COOKIE_NAME } from "@/shared/config/routes";
import { mockLoginForRole, mockMe } from "../api/auth.mock";
import type { Role } from "@/shared/types/auth";

// Temporary adapter. Disable NEXT_PUBLIC_USE_MOCK_AUTH to return to real auth.
export async function persistMockSession(token: string) {
  if (!env.USE_MOCK_AUTH) throw new Error("Acesso temporário indisponível.");
  await mockMe(token);
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}
export async function startMockSession(role: Role) {
  if (!env.USE_MOCK_AUTH) throw new Error("Acesso temporário indisponível.");
  const session = await mockLoginForRole(role);
  await persistMockSession(session.token);
  return session.user;
}
