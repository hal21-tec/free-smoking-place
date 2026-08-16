import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureGuestUser, parseGuestIdHeader } from "@/lib/guest";

export type ActiveUser = {
  id: string;
  name: string;
  profileCompleted: boolean;
  isGuest?: boolean;
};

type Ok = { user: ActiveUser; error?: undefined };
type Fail = { user?: undefined; error: NextResponse };

type Options = {
  /** Allow users who have not finished onboarding (username + brand). */
  allowIncompleteProfile?: boolean;
};

/**
 * Require a logged-in user who has finished password setup (and usually profile).
 */
export async function requireActiveUser(opts?: Options): Promise<Ok | Fail> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      error: NextResponse.json({ error: "ログインが必要です" }, { status: 401 }),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      mustChangePassword: true,
      profileCompleted: true,
    },
  });

  if (!user) {
    return {
      error: NextResponse.json({ error: "ログインが必要です" }, { status: 401 }),
    };
  }

  if (user.mustChangePassword) {
    return {
      error: NextResponse.json(
        { error: "先にパスワードを設定してください" },
        { status: 403 },
      ),
    };
  }

  if (!opts?.allowIncompleteProfile && !user.profileCompleted) {
    return {
      error: NextResponse.json(
        {
          error: "先にユーザー名と銘柄を設定してください",
          code: "PROFILE_INCOMPLETE",
        },
        { status: 403 },
      ),
    };
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      profileCompleted: user.profileCompleted,
      isGuest: false,
    },
  };
}

/**
 * Logged-in user, or anonymous guest via `X-Guest-Id` (check-in / review).
 */
export async function requireActor(req: Request, opts?: Options): Promise<Ok | Fail> {
  const session = await auth();
  if (session?.user?.id) {
    return requireActiveUser({
      ...opts,
      allowIncompleteProfile: opts?.allowIncompleteProfile ?? true,
    });
  }

  const guestId = parseGuestIdHeader(req);
  if (!guestId) {
    return {
      error: NextResponse.json({ error: "ログインが必要です" }, { status: 401 }),
    };
  }

  try {
    const user = await ensureGuestUser(guestId);
    return {
      user: {
        id: user.id,
        name: user.name,
        profileCompleted: true,
        isGuest: true,
      },
    };
  } catch {
    return {
      error: NextResponse.json({ error: "ゲストの準備に失敗しました" }, { status: 500 }),
    };
  }
}

/** Session user id, or guest id if present — never creates a guest. */
export async function optionalActorId(req: Request): Promise<string | null> {
  const session = await auth();
  if (session?.user?.id) return session.user.id;
  return parseGuestIdHeader(req);
}
