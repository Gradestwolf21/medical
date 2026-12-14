import { NextResponse } from "next/server";
import { z } from "zod";
import { resetPasswordSchema } from "@/lib/validations/schemas";
import { hashOpaqueToken, hashPassword } from "@/lib/auth/password";
import { getSessionUser, setSessionCookie } from "@/lib/auth/session";
import { isMongoConfigured } from "@/lib/mongodb/client";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type { UserRole } from "@/types/database";

const resetPayloadSchema = resetPasswordSchema.and(
  z.object({
    token: z.string().min(10).optional(),
  })
);

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth:reset:${ip}`, 10, 60_000);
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
  const parsed = resetPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
    return NextResponse.json(
      { error: firstIssue || "Invalid password reset request" },
      { status: 400 }
    );
  }

  try {
    const db = await getDbReady();
    const nowIso = new Date().toISOString();
    let targetUserId: string | null = null;

    if (parsed.data.token) {
      const tokenHash = hashOpaqueToken(parsed.data.token);
      const tokenDoc = await db
        .collection<{ id: string; user_id: string; expires_at: string; used_at: string | null }>(
          MONGO_COLLECTIONS.PASSWORD_RESET_TOKENS
        )
        .findOne(
          {
            token_hash: tokenHash,
            used_at: null,
            expires_at: { $gt: nowIso },
          },
          { projection: { _id: 0 } }
        );

      if (!tokenDoc) {
        return NextResponse.json(
          { error: "Password reset link is invalid or has expired." },
          { status: 400 }
        );
      }

      targetUserId = tokenDoc.user_id;
      await db
        .collection(MONGO_COLLECTIONS.PASSWORD_RESET_TOKENS)
        .updateOne({ id: tokenDoc.id }, { $set: { used_at: nowIso } });
    } else {
      const sessionUser = await getSessionUser();
      if (!sessionUser) {
        return NextResponse.json(
          { error: "Please open a valid password reset link or sign in first." },
          { status: 401 }
        );
      }
      targetUserId = sessionUser.id;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const updatedUser = await db
      .collection<{ id: string; email: string; role: UserRole }>(MONGO_COLLECTIONS.USERS)
      .findOneAndUpdate(
        { id: targetUserId },
        { $set: { password_hash: passwordHash, updated_at: nowIso } },
        { returnDocument: "after", projection: { _id: 0, id: 1, email: 1, role: 1 } }
      );

    if (!updatedUser) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    await setSessionCookie({
      id: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update password" },
      { status: 500 }
    );
  }
}
