import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { DEMO_MAX_USERS, USERNAME_RE } from "@/lib/auth-users";

export const INVITE_COOKIE = "fsp_invite";

export function googleAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

function sanitizeUsernameBase(raw: string): string {
  let s = raw.toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_");
  s = s.replace(/^[^a-z]+/, "");
  if (!s) s = "user";
  if (s.length < 3) s = `${s}xxx`.slice(0, 3);
  return s.slice(0, 16);
}

async function allocateUsername(preferred: string): Promise<string> {
  const base = sanitizeUsernameBase(preferred);
  for (let i = 0; i < 50; i++) {
    const candidate =
      i === 0 ? base : `${base.slice(0, 14)}${i}`.slice(0, 20);
    if (!USERNAME_RE.test(candidate)) continue;
    const taken = await prisma.user.findUnique({
      where: { name: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `g_${randomBytes(4).toString("hex")}`;
}

/** Create DB user for a new Google account (invite already verified). */
export async function createGoogleUser(email: string, nameHint?: string | null) {
  const emailLower = email.toLowerCase();
  const local = emailLower.split("@")[0] ?? "user";
  const name = await allocateUsername(nameHint?.replace(/\s+/g, "_") || local);
  const passwordHash = await bcrypt.hash(randomBytes(32).toString("hex"), 10);
  return prisma.user.create({
    data: {
      name,
      email: emailLower,
      passwordHash,
      mustChangePassword: false,
      points: 0,
    },
  });
}

export async function readInviteCookie(): Promise<boolean> {
  const jar = await cookies();
  return jar.get(INVITE_COOKIE)?.value === "1";
}

export async function clearInviteCookie() {
  const jar = await cookies();
  jar.delete(INVITE_COOKIE);
}

export async function assertCanCreateGoogleUser(): Promise<
  "ok" | "invite" | "full"
> {
  const count = await prisma.user.count();
  if (count >= DEMO_MAX_USERS) return "full";
  if (!(await readInviteCookie())) return "invite";
  return "ok";
}
