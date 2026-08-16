import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { prisma } from "./prisma";
import {
  clearInviteCookie,
  createGoogleUser,
  googleAuthConfigured,
} from "./google-auth";
import { DEMO_MAX_USERS } from "./auth-users";

if (!googleAuthConfigured()) {
  console.warn(
    "[auth] GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET が未設定です。Googleログインは使えません。",
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: googleAuthConfigured()
    ? [
        Google({
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),
      ]
    : [],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return false;

      const email = profile?.email?.toLowerCase();
      if (!email) return "/login?error=google";

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) return true;

      const count = await prisma.user.count();
      if (count >= DEMO_MAX_USERS) return "/login?error=full";

      await createGoogleUser(email, profile?.name);
      await clearInviteCookie();
      return true;
    },
    async jwt({ token, trigger, account, profile }) {
      if (account?.provider === "google" && profile?.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: profile.email.toLowerCase() },
          select: {
            id: true,
            name: true,
            points: true,
            isSubscribed: true,
            subExpiresAt: true,
            mustChangePassword: true,
            profileCompleted: true,
            brand: true,
          },
        });
        if (dbUser) {
          token.sub = dbUser.id;
          token.name = dbUser.name;
          token.points = dbUser.points;
          token.mustChangePassword = false;
          token.profileCompleted = dbUser.profileCompleted;
          token.brand = dbUser.brand;
          token.isSubscribed =
            dbUser.isSubscribed &&
            (!dbUser.subExpiresAt || dbUser.subExpiresAt > new Date());
        }
        return token;
      }

      if (trigger === "update" && token.sub) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.sub as string },
          select: {
            points: true,
            isSubscribed: true,
            subExpiresAt: true,
            name: true,
            profileCompleted: true,
            brand: true,
          },
        });
        if (dbUser) {
          token.points = dbUser.points;
          token.name = dbUser.name;
          token.mustChangePassword = false;
          token.profileCompleted = dbUser.profileCompleted;
          token.brand = dbUser.brand;
          token.isSubscribed =
            dbUser.isSubscribed &&
            (!dbUser.subExpiresAt || dbUser.subExpiresAt > new Date());
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.name = (token.name as string) ?? session.user.name;
        session.user.points = (token.points as number) ?? 0;
        session.user.isSubscribed = Boolean(token.isSubscribed);
        session.user.mustChangePassword = false;
        session.user.profileCompleted = token.profileCompleted !== false;
        session.user.brand = (token.brand as string | null) ?? null;
      }
      return session;
    },
  },
});
