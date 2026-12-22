import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/lib/validations/schemas";
import { generateOpaqueToken, hashOpaqueToken } from "@/lib/auth/password";
import { isMongoConfigured } from "@/lib/mongodb/client";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { isEmailConfigured, sendEmailNotification } from "@/lib/notifications/email";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth:forgot:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MongoDB is not configured in .env.local." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
  }

  try {
    const db = await getDbReady();
    const email = parsed.data.email.trim().toLowerCase();
    const userDoc = await db
      .collection<{ id: string; email: string }>(MONGO_COLLECTIONS.USERS)
      .findOne({ email }, { projection: { _id: 0, id: 1, email: 1 } });

    const emailConfigured = isEmailConfigured();
    let emailSent = false;
    let devResetPath: string | null = null;

    if (userDoc) {
      const rawToken = generateOpaqueToken(32);
      const tokenHash = hashOpaqueToken(rawToken);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 60 * 60_000).toISOString();

      await db.collection(MONGO_COLLECTIONS.PASSWORD_RESET_TOKENS).insertOne({
        id: randomUUID(),
        user_id: userDoc.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
        used_at: null,
        created_at: now.toISOString(),
      });

      const resetPath = `/reset-password?token=${encodeURIComponent(rawToken)}`;

      if (emailConfigured) {
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
        const resetLink = `${appUrl}${resetPath}`;
        const emailRes = await sendEmailNotification({
          to: userDoc.email,
          subject: "Reset your MediCare password",
          text: `You requested a password reset for your MediCare account.\n\nOpen this link within 1 hour to set a new password:\n${resetLink}\n\nIf you did not request this, you can safely ignore this email.`,
        });
        emailSent = emailRes.ok;
      } else if (process.env.NODE_ENV !== "production") {
        devResetPath = resetPath;
      }
    }

    return NextResponse.json({
      ok: true,
      emailConfigured,
      emailSent,
      ...(devResetPath ? { devResetPath } : {}),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process password reset" },
      { status: 500 }
    );
  }
}
