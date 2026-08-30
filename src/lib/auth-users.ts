import { z } from "zod";

/** Demo invite cap (existing users count toward this). */
export const DEMO_MAX_USERS = 50;

/** Temporary password for the 4 seed accounts until they set their own. */
export const DEMO_TEMP_PASSWORD = "612";

export const USERNAME_RE = /^[a-z][a-z0-9_]{2,19}$/;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    USERNAME_RE,
    "ユーザー名は半角ローマ字小文字で、先頭は英字・3〜20文字（a-z 0-9 _）",
  );

export const passwordSchema = z
  .string()
  .min(6, "パスワードは6文字以上")
  .max(72, "パスワードが長すぎます");

export function getInviteCode(): string {
  return (process.env.INVITE_CODE ?? "").trim();
}

export function inviteCodeOk(input: string): boolean {
  const expected = getInviteCode();
  if (!expected) return false;
  return input.trim() === expected;
}

export function demoEmailForUsername(username: string): string {
  return `${username}@demo.local`;
}

/** Temporary name assigned at Google signup until the user chooses one. */
export function isPendingUsername(name: string | null | undefined): boolean {
  return Boolean(name && /^g_[0-9a-f]{8,16}$/i.test(name));
}
