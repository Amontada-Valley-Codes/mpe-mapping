import "server-only";
import { cookies } from "next/headers";
import { request } from "@/shared/lib/http";
import { SESSION_COOKIES, SessionContractError } from "../api/contracts";

/**
 * O backend exige token CSRF em todo POST, PUT, PATCH e DELETE (menos o
 * login). Busca o token e monta os cabeçalhos com a sessão e o cookie _csrf.
 * Use no lugar do `token` nas chamadas que alteram dados.
 */
export async function csrfHeaders() {
  const { data, headers } = await request<{ data: { csrfToken: string } }>(
    "/auth/csrf",
  );
  if (!data?.data?.csrfToken) throw new SessionContractError();
  const csrfCookie = headers
    .getSetCookie()
    .map((value) => value.split(";", 1)[0])
    .find((value) => value.startsWith("_csrf="));
  if (!csrfCookie) throw new SessionContractError();
  const jar = await cookies();
  const session = SESSION_COOKIES.map((name) => jar.get(name))
    .filter((cookie) => !!cookie)
    .map((cookie) => `${cookie.name}=${cookie.value}`);
  return {
    Cookie: [...session, csrfCookie].join("; "),
    "csrf-token": data.data.csrfToken,
  };
}
