import { AuthError } from "next-auth";
import { NextResponse } from "next/server";
import { signIn } from "@/lib/auth";

export async function POST(req: Request) {
  const form = await req.formData();
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");

  const loginUrl = new URL("/login", req.url);

  if (!username || !password) {
    loginUrl.searchParams.set("error", "empty");
    return NextResponse.redirect(loginUrl, 303);
  }

  try {
    await signIn("credentials", {
      email: username,
      password,
      redirectTo: "/",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      loginUrl.searchParams.set("error", "auth");
      return NextResponse.redirect(loginUrl, 303);
    }
    // Successful login throws a redirect — must rethrow
    throw error;
  }

  return NextResponse.redirect(new URL("/", req.url), 303);
}
