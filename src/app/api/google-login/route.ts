import { AuthError } from "next-auth";
import { NextResponse } from "next/server";
import { signIn } from "@/lib/auth";
import { googleAuthConfigured } from "@/lib/google-auth";
import { clientIp, rateLimitAllow } from "@/lib/rate-limit";

function safeCallbackUrl(raw: string, reqUrl: string): string {
  const fallback = "/";
  const v = raw.trim() || fallback;
  if (!v.startsWith("/") || v.startsWith("//")) return fallback;
  try {
    // Reject absolute URLs disguised as path
    const u = new URL(v, reqUrl);
    if (u.origin !== new URL(reqUrl).origin) return fallback;
    return `${u.pathname}${u.search}`;
  } catch {
    return fallback;
  }
}

/** Start Google OAuth (no invite code). */
export async function POST(req: Request) {
  const loginUrl = new URL("/login", req.url);

  if (!googleAuthConfigured()) {
    loginUrl.searchParams.set("error", "google");
    return NextResponse.redirect(loginUrl, 303);
  }

  if (!rateLimitAllow(`google-login:${clientIp(req)}`, 20, 15 * 60_000)) {
    loginUrl.searchParams.set("error", "rate");
    return NextResponse.redirect(loginUrl, 303);
  }

  const form = await req.formData();
  const redirectTo = safeCallbackUrl(String(form.get("callbackUrl") ?? "/"), req.url);

  try {
    await signIn("google", { redirectTo });
  } catch (error) {
    if (error instanceof AuthError) {
      loginUrl.searchParams.set("error", "google");
      return NextResponse.redirect(loginUrl, 303);
    }
    throw error;
  }

  return NextResponse.redirect(new URL(redirectTo, req.url), 303);
}
