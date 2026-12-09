import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./lib/auth";

const PUBLIC_PATHS = new Set([
  "/",
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/public/menus",
  "/api/public/orders",
]);

function isStaticAsset(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname === "/apple-icon" ||
    pathname.startsWith("/apple-icon?") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?)$/i.test(pathname)
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isStaticAsset(pathname)) {
    return NextResponse.next();
  }

  // Legacy admin route redirects -> /admin/*
  if (
    pathname === "/menus" ||
    pathname === "/users" ||
    pathname === "/orders/new" ||
    /^\/orders\/[^/]+\/(?:edit|invoice)(?:\/|$)/.test(pathname)
  ) {
    return NextResponse.redirect(new URL(`/admin${pathname}`, request.url));
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  // Public routes
  if (PUBLIC_PATHS.has(pathname)) {
    if (pathname === "/login" && session) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  // Unauthenticated request to protected routes (/admin/* or protected /api/*)
  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Belum login atau sesi kedaluwarsa." },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // RBAC: SUPER_ADMIN only
  if (pathname.startsWith("/admin/users") || pathname.startsWith("/api/users")) {
    if (session.role !== "SUPER_ADMIN") {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Hanya Owner (SUPER_ADMIN) yang dapat mengakses fitur ini." },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL("/admin", request.url));
    }
  }

  // RBAC: ADMIN & SUPER_ADMIN only (STAFF cannot open order create/edit/invoice, menus, or excel export)
  const adminOnlyPrefixes = [
    "/admin/menus",
    "/admin/orders/new",
    "/api/orders/export",
  ];
  const isAdminOnlyOrderRoute =
    /^\/admin\/orders\/[^/]+\/(?:edit|invoice)(?:\/|$)/.test(pathname);

  if (
    adminOnlyPrefixes.some((prefix) => pathname.startsWith(prefix)) ||
    isAdminOnlyOrderRoute
  ) {
    if (session.role === "STAFF") {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Role Dapur / Kurir tidak memiliki akses ke halaman ini." },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL("/admin", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
