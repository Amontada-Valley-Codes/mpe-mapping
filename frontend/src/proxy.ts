import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME } from "@/shared/config/routes";

const PROTEGIDAS = [
  "/gestor",
  "/empresa",
  "/admin",
  "/analytics",
  // O visitante só vê a home; o painel do município pede uma conta (grátis).
  "/poder-publico",
  "/assinar",
];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const precisaLogin = PROTEGIDAS.some((p) => pathname.startsWith(p));
  const temToken =
    req.cookies.has(COOKIE_NAME) || req.cookies.has("access_token");

  if (precisaLogin && !temToken) {
    const login = new URL("/login", req.url);
    // Depois de entrar, a pessoa volta para onde estava (com município e ano).
    if (pathname.startsWith("/poder-publico") || pathname.startsWith("/assinar"))
      login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/gestor/:path*",
    "/empresa/:path*",
    "/admin/:path*",
    "/analytics/:path*",
    "/poder-publico/:path*",
    "/poder-publico",
    "/assinar/:path*",
    "/assinar",
  ],
};
