import { env } from "@/shared/config/env";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
  }
}
interface RequestOptions extends Omit<RequestInit, "body"> {
  token?: string;
  body?: unknown;
}
export async function request<T>(
  path: string,
  opts: RequestOptions = {},
): Promise<{ data: T; headers: Headers }> {
  const { token, body, headers, ...rest } = opts;
  const multipart = body instanceof FormData;
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");
  if (body !== undefined && !multipart)
    requestHeaders.set("Content-Type", "application/json");
  // O backend recusa escrita sem Origin. No servidor (server actions) o
  // fetch não manda Origin sozinho; o navegador não deixa trocar este valor.
  const method = (rest.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && !requestHeaders.has("Origin"))
    requestHeaders.set("Origin", env.SITE_ORIGIN);
  // Atlas autentica por cookie, não por Bearer.
  if (token)
    requestHeaders.set("Cookie", `access_token=${encodeURIComponent(token)}`);
  const res = await fetch(`${env.API_URL.replace(/\/$/, "")}${path}`, {
    ...rest,
    cache: "no-store",
    redirect: "error",
    // O Render gratuito pode levar quase um minuto para acordar o backend e a API de dados.
    signal: rest.signal ?? AbortSignal.timeout(75_000),
    headers: requestHeaders,
    body: multipart
      ? body
      : body !== undefined
        ? JSON.stringify(body)
        : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.error?.message ?? data?.message;
    throw new HttpError(
      res.status,
      typeof message === "string"
        ? message
        : "Não foi possível consultar o Atlas.",
      data,
    );
  }
  return { data: data as T, headers: res.headers };
}
export async function http<T>(
  path: string,
  opts: RequestOptions = {},
): Promise<T> {
  return (await request<T>(path, opts)).data;
}
