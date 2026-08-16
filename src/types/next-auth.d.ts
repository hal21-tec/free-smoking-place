import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      points: number;
      isSubscribed: boolean;
      mustChangePassword: boolean;
      profileCompleted: boolean;
      brand: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    mustChangePassword?: boolean;
    profileCompleted?: boolean;
    brand?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    points?: number;
    isSubscribed?: boolean;
    mustChangePassword?: boolean;
    profileCompleted?: boolean;
    brand?: string | null;
  }
}
