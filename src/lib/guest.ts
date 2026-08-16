import { prisma } from "@/lib/prisma";

/** Client-generated guest ids: `g_` + 32 hex chars */
const GUEST_ID_RE = /^g_[a-f0-9]{32}$/i;

export function isGuestUserId(id: string): boolean {
  return GUEST_ID_RE.test(id);
}

export function isGuestUserName(name: string): boolean {
  return name.startsWith("guest_");
}

export function displayUserName(name: string): string {
  return isGuestUserName(name) ? "ゲスト" : name;
}

export function parseGuestIdHeader(req: Request): string | null {
  const raw = req.headers.get("x-guest-id")?.trim() ?? "";
  if (!GUEST_ID_RE.test(raw)) return null;
  return raw.toLowerCase();
}

/**
 * Ensure a lightweight User row exists for anonymous check-in / review.
 * Id matches the client guest token so cooldowns stick across reloads.
 */
export async function ensureGuestUser(guestId: string) {
  const existing = await prisma.user.findUnique({
    where: { id: guestId },
    select: { id: true, name: true, profileCompleted: true },
  });
  if (existing) return existing;

  const short = guestId.slice(2, 14);
  try {
    return await prisma.user.create({
      data: {
        id: guestId,
        name: `guest_${short}`,
        email: `guest_${guestId}@guest.local`,
        passwordHash: "!", // not a usable login hash
        profileCompleted: true,
        mustChangePassword: false,
      },
      select: { id: true, name: true, profileCompleted: true },
    });
  } catch {
    // Race: another request created the same guest
    const again = await prisma.user.findUnique({
      where: { id: guestId },
      select: { id: true, name: true, profileCompleted: true },
    });
    if (!again) throw new Error("ゲストの作成に失敗しました");
    return again;
  }
}
