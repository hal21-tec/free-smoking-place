import { NextResponse } from "next/server";

/** Credentials login removed — use Google. */
export async function POST(req: Request) {
  return NextResponse.redirect(new URL("/login", req.url), 303);
}
