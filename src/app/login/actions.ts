"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";

export type LoginState = {
  error?: string;
};

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "ユーザー名とパスワードを入力してください" };
  }

  try {
    await signIn("credentials", {
      email: username,
      password,
      redirectTo: "/",
    });
    return {};
  } catch (error) {
    // Successful signIn throws a redirect; rethrow it
    if (error instanceof AuthError) {
      return { error: "ユーザー名またはパスワードが違います" };
    }
    throw error;
  }
}
