import { NextResponse } from "next/server";

/** Username registration removed — use Google. */
export async function POST(req: Request) {
  return NextResponse.redirect(new URL("/login", req.url), 303);
}
