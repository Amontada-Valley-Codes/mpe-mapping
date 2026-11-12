import { cookies } from "next/headers";
import { authApi } from "@/features/auth/api/auth.api";
import { SESSION_COOKIES } from "@/features/auth/api/contracts";
import { env } from "@/shared/config/env";
import { COOKIE_NAME } from "@/shared/config/routes";

// POST de formulário em vez de server action: server actions saem em fila, e
// sair esperava os dados que a página ainda estava carregando.
export async function POST(request: Request) {
  // Só o próprio site pode encerrar a sessão (outra página não derruba ninguém).
  const origin = request.headers.get("origin");
  if (origin !== env.SITE_ORIGIN && origin !== new URL(request.url).origin)
    return new Response(null, { status: 403 });
  try {
    // Encerra a sessão no backend; se ele falhar, a pessoa sai mesmo assim.
    await authApi.logout();
  } catch {}
  const jar = await cookies();
  for (const name of [COOKIE_NAME, ...SESSION_COOKIES]) jar.delete(name);
  return new Response(null, { status: 303, headers: { Location: "/login" } });
}
