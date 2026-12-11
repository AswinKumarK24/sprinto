import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

function sanitizeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const isAuthenticated = Boolean(req.auth?.user);

  const isAuthPage =
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password");

  const isProtectedRoute =
    pathname === "/" ||
    pathname.startsWith("/projects") ||
    pathname.startsWith("/join") ||
    pathname.startsWith("/my-tasks");

  if (!isAuthenticated && isProtectedRoute) {
    const loginUrl = new URL("/login", req.url);
    const fullTarget = `${pathname}${search}`;
    loginUrl.searchParams.set("callbackUrl", fullTarget);
    return NextResponse.redirect(loginUrl);
  }

  if (
    isAuthenticated &&
    (pathname.startsWith("/login") || pathname.startsWith("/register"))
  ) {
    const safeTarget = sanitizeCallbackUrl(
      req.nextUrl.searchParams.get("callbackUrl")
    );
    return NextResponse.redirect(new URL(safeTarget, req.url));
  }

  // Keep auth pages accessible when unauthenticated
  if (!isAuthenticated && !isAuthPage && !isProtectedRoute) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
