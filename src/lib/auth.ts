import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "./prisma";

const credentialsSchema = z.object({
  // username or email
  email: z.string().min(1),
  password: z.string().min(3),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const id = parsed.data.email.trim();
        const idLower = id.toLowerCase();

        const user = await prisma.user.findFirst({
          where: {
            OR: [{ email: idLower }, { name: id }, { name: idLower }],
          },
        });
        if (!user) return null;

        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!ok) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      // Only hit DB on login / session update — avoid extra latency every request
      if (user || trigger === "update") {
        const userId = user?.id ?? (token.sub as string | undefined);
        if (user) {
          token.sub = user.id;
          token.name = user.name;
          token.points = 0;
          token.isSubscribed = false;
        }
        if (userId) {
          const dbUser = await prisma.user.findUnique({
            where: { id: userId },
            select: {
              points: true,
              isSubscribed: true,
              subExpiresAt: true,
              name: true,
            },
          });
          if (dbUser) {
            token.points = dbUser.points;
            token.name = dbUser.name;
            token.isSubscribed =
              dbUser.isSubscribed &&
              (!dbUser.subExpiresAt || dbUser.subExpiresAt > new Date());
          }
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
      }
      return session;
    },
  },
});
