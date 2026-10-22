import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME } from "@/shared/config/routes";

const PROTEGIDAS = ["/gestor", "/empresa", "/admin", "/analytics"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const precisaLogin = PROTEGIDAS.some((p) => pathname.startsWith(p));
  const temToken =
    req.cookies.has(COOKIE_NAME) || req.cookies.has("access_token");

  if (precisaLogin && !temToken) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/gestor/:path*",
    "/empresa/:path*",
    "/admin/:path*",
    "/analytics/:path*",
  ],
};
