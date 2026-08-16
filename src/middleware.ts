import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/** Pages anyone can open without login (browse). */
const publicPagePaths = ["/", "/login", "/places", "/ranking"];

/** Pages that always require login. */
const authRequiredPages = ["/me", "/onboarding"];

function isPublicApi(pathname: string, method: string): boolean {
  if (pathname === "/api/google-login" || pathname.startsWith("/api/google-login/"))
    return true;
  if (pathname.startsWith("/api/auth")) return true;
  // Map browse: list places without login
  if (pathname === "/api/places" && method === "GET") return true;
  if (pathname === "/api/memories" && method === "GET") return true;
  // Temporary one-shot Test 80/90 purge (token + exact titles in route)
  if (pathname === "/api/admin/purge-test-places" && method === "POST") return true;
  // Check-in / review allowed for guests (API resolves actor via X-Guest-Id)
  if (method === "POST" && /^\/api\/places\/[^/]+\/checkins$/.test(pathname)) return true;
  if (method === "POST" && /^\/api\/places\/[^/]+\/reviews$/.test(pathname)) return true;
  return false;
}

function hasSession(req: NextRequest): boolean {
  return Boolean(
    req.cookies.get("authjs.session-token")?.value ||
      req.cookies.get("__Secure-authjs.session-token")?.value ||
      req.cookies.get("next-auth.session-token")?.value ||
      req.cookies.get("__Secure-next-auth.session-token")?.value,
  );
}

function pathMatches(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt"
  ) {
    return NextResponse.next();
  }

  if (
    pathname === "/register" ||
    pathname.startsWith("/register/") ||
    pathname === "/set-password" ||
    pathname.startsWith("/set-password/")
  ) {
    return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  }

  if (pathname.startsWith("/api/")) {
    if (
      pathname === "/api/login" ||
      pathname.startsWith("/api/login/") ||
      pathname === "/api/register" ||
      pathname.startsWith("/api/register/") ||
      pathname === "/api/set-password" ||
      pathname.startsWith("/api/set-password/")
    ) {
      return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
    }
    if (isPublicApi(pathname, req.method)) {
      return NextResponse.next();
    }
    if (!hasSession(req)) {
      return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
    }
    return NextResponse.next();
  }

  const loggedIn = hasSession(req);

  if (loggedIn && pathname === "/login") {
    const cb = req.nextUrl.searchParams.get("callbackUrl");
    const dest =
      cb && cb.startsWith("/") && !cb.startsWith("//") ? cb : "/";
    return NextResponse.redirect(new URL(dest, req.nextUrl.origin));
  }

  const needsAuth = authRequiredPages.some((p) => pathMatches(pathname, p));
  if (!loggedIn && needsAuth) {
    const login = new URL("/login", req.nextUrl.origin);
    login.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(login);
  }

  // Everything else is browsable (map home, ranking, public place pages)
  void publicPagePaths;
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
