import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth/session";
import { purgeUserFromMongo } from "@/lib/mongodb/repositories";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function DELETE(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`privacy:delete:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await purgeUserFromMongo(user.id);
    await clearSessionCookie();
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete account" },
      { status: 500 }
    );
  }
}
