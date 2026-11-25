import "server-only";
import { cookies } from "next/headers";
import { env } from "@/shared/config/env";
import { http, request } from "@/shared/lib/http";
import { mockLogin, mockMe } from "./auth.mock";
import { csrfHeaders } from "../server/csrf";
import {
  parseSession,
  readSessionCookies,
  SESSION_COOKIES,
  SessionContractError,
} from "./contracts";

/** Copia os cookies de sessão que o backend devolveu para o navegador. */
export async function persistSession(values: Record<string, string>) {
  const jar = await cookies();
  for (const name of SESSION_COOKIES) {
    if (values[name])
      jar.set(name, values[name], {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });
  }
}
export const authApi = {
  async login(email: string, senha: string) {
    if (env.USE_MOCK_AUTH) return mockLogin(email, senha);
    const response = await request<unknown>("/auth/login", {
      method: "POST",
      body: { email, senha },
    });
    const loginUser = parseSession(response.data);
    const values = readSessionCookies(response.headers);
    if (!values.access_token || !values.refresh_token)
      throw new SessionContractError();
    // A identidade deve ser confirmada pelo backend em cada sessão.
    const user = parseSession(
      await http<unknown>("/auth/me", {
        headers: { Cookie: `access_token=${values.access_token}` },
      }),
    );
    if (user.id !== loginUser.id || user.role !== loginUser.role)
      throw new SessionContractError();
    await persistSession(values);
    return { token: values.access_token, user };
  },
  async me(token: string) {
    return env.USE_MOCK_AUTH
      ? mockMe(token)
      : parseSession(
          await http<unknown>("/auth/me", {
            headers: { Cookie: `access_token=${token}` },
          }),
        );
  },
  async refresh() {
    if (env.USE_MOCK_AUTH) throw new SessionContractError();
    const response = await request<unknown>("/auth/refresh", {
      method: "POST",
      headers: await csrfHeaders(),
    });
    const values = readSessionCookies(response.headers);
    if (!values.access_token || !values.refresh_token)
      throw new SessionContractError();
    const user = await this.me(values.access_token);
    await persistSession(values);
    return user;
  },
  async logout() {
    if (!env.USE_MOCK_AUTH)
      await http("/auth/logout", {
        method: "POST",
        headers: await csrfHeaders(),
      });
    const jar = await cookies();
    for (const name of SESSION_COOKIES) jar.delete(name);
  },
};
