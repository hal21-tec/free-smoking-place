import { NextResponse } from "next/server";

/** Password change removed — Google only. */
export async function POST(req: Request) {
  return NextResponse.redirect(new URL("/login", req.url), 303);
}
