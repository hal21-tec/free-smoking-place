import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      points: number;
      isSubscribed: boolean;
    } & DefaultSession["user"];
  }
}
