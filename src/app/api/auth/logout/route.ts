import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";

function getSafeRedirect(target: string | null): string {
  if (!target || !target.startsWith("/") || target.startsWith("//")) {
    return "/login";
  }
  return target;
}

export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ signedOut: true });
}

export async function GET(request: Request) {
  await clearSessionCookie();
  const { searchParams, origin } = new URL(request.url);
  const nextPath = getSafeRedirect(searchParams.get("redirect"));
  return NextResponse.redirect(`${origin}${nextPath}`);
}
