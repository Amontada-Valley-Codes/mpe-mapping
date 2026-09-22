const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

const UNAUTHORIZED_EVENT = "atlas:unauthorized";

type ApiRequestOptions = RequestInit & {
  csrf?: boolean;
};

type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    requestId?: string;
    details?: unknown;
  };
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let csrfToken: string | null = null;

function getApiUrl(): string {
  if (!API_URL) {
    throw new Error("NEXT_PUBLIC_API_URL não configurada.");
  }

  return API_URL;
}

/**
 * Indica se há uma API real configurada para este ambiente.
 *
 * Usado pelas camadas de serviço para decidir entre chamar o backend real
 * ou operar em modo de demonstração (ERS Seção 24): quando não há URL
 * configurada, a ausência de backend é uma condição esperada, não um erro
 * — a aplicação deve continuar funcionando com dados determinísticos. Se a
 * URL está configurada e a chamada falha, o erro real deve ser exibido,
 * nunca mascarado por dados de demonstração.
 */
export function isApiConfigured(): boolean {
  return Boolean(API_URL);
}

async function createApiError(
  response: Response,
): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as
    | ApiErrorBody
    | null;

  return new ApiError(
    response.status,
    body?.error?.code ?? "UNKNOWN_ERROR",
    body?.error?.message ??
      "Não foi possível concluir a operação.",
    body?.error?.requestId,
    body?.error?.details,
  );
}

function notifyUnauthorized(): void {
  clearClientSecurityState();

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
}

async function throwApiError(
  response: Response,
): Promise<never> {
  if (response.status === 401) {
    notifyUnauthorized();
  }

  throw await createApiError(response);
}

export function subscribeToUnauthorized(
  listener: () => void,
): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  window.addEventListener(UNAUTHORIZED_EVENT, listener);

  return () => {
    window.removeEventListener(UNAUTHORIZED_EVENT, listener);
  };
}

export async function getCsrfToken(): Promise<string> {
  if (csrfToken) {
    return csrfToken;
  }

  const response = await fetch(`${getApiUrl()}/auth/csrf`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: {
      accept: "application/json",
    },
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  const body = (await response.json()) as {
    data: {
      token: string;
    };
  };

  csrfToken = body.data.token;

  return csrfToken;
}

export function clearClientSecurityState(): void {
  csrfToken = null;
}

export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const mutation = !["GET", "HEAD", "OPTIONS"].includes(method);
  const headers = new Headers(options.headers);

  headers.set("accept", "application/json");

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("content-type", "application/json");
  }

  if (mutation && options.csrf !== false) {
    headers.set("x-csrf-token", await getCsrfToken());
  }

  const response = await fetch(`${getApiUrl()}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  if (!response.ok) {
    return throwApiError(response);
  }

  const body = (await response.json()) as {
    data: T;
  };

  return body.data;
}

export async function apiDownload(
  path: string,
): Promise<Blob> {
  const response = await fetch(`${getApiUrl()}${path}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: {
      accept:
        "application/pdf, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.blob();
}