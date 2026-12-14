import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { attachPatientsToConnections, getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { familyInviteSchema, familyUpdateSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type { ConsentRecordRow, FamilyConnectionRow, ProfileRow } from "@/types/database";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDbReady();
  const profile = await db
    .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
    .findOne({ id: user.id }, { projection: { _id: 0, email: 1 } });

  const userEmail = (profile?.email ?? user.email).toLowerCase();

  const [outgoing, incomingRaw] = await Promise.all([
    db
      .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .find({ patient_id: user.id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .toArray(),
    db
      .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .find(
        {
          patient_id: { $ne: user.id },
          $or: [{ member_id: user.id }, { invited_email: userEmail }],
        },
        { projection: { _id: 0 } }
      )
      .sort({ created_at: -1 })
      .toArray(),
  ]);

  const incoming = await attachPatientsToConnections(incomingRaw);
  return NextResponse.json({ outgoing, incoming });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`family:invite:${ip}`, 20, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = familyInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const invitedEmail = parsed.data.invited_email.trim().toLowerCase();
  if (invitedEmail === user.email.toLowerCase()) {
    return NextResponse.json(
      { error: "You cannot invite your own email address." },
      { status: 400 }
    );
  }

  const db = await getDbReady();
  const nowIso = new Date().toISOString();

  // Check if invited user already exists so member_id can be linked if desired, or keep null until accepted
  const existingInvitee = await db
    .collection<{ id: string }>(MONGO_COLLECTIONS.USERS)
    .findOne({ email: invitedEmail }, { projection: { _id: 0, id: 1 } });

  const existingConn = await db
    .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
    .findOne({ patient_id: user.id, invited_email: invitedEmail }, { projection: { _id: 1 } });

  if (existingConn) {
    return NextResponse.json(
      { error: "An invitation for this email address already exists." },
      { status: 409 }
    );
  }

  const consent: ConsentRecordRow = {
    id: randomUUID(),
    user_id: user.id,
    consent_type: "family_sharing",
    granted: parsed.data.consent_given,
    purpose: `Family reminder escalation sharing with ${invitedEmail}`,
    created_at: nowIso,
  };

  const connection: FamilyConnectionRow = {
    id: randomUUID(),
    patient_id: user.id,
    member_id: existingInvitee?.id ?? null,
    invited_email: invitedEmail,
    member_name: parsed.data.member_name,
    relationship: parsed.data.relationship,
    member_role: parsed.data.member_role,
    status: "pending",
    consent_given: parsed.data.consent_given,
    consent_given_at: nowIso,
    receive_alerts: parsed.data.receive_alerts,
    share_medicine_names: parsed.data.share_medicine_names,
    waiting_period_minutes: parsed.data.waiting_period_minutes,
    follow_up_minutes: parsed.data.follow_up_minutes,
    created_at: nowIso,
    updated_at: nowIso,
  };

  await Promise.all([
    db.collection<ConsentRecordRow>(MONGO_COLLECTIONS.CONSENT_RECORDS).insertOne(consent),
    db
      .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .insertOne({ ...connection }),
  ]);

  return NextResponse.json({ connection }, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = familyUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = await getDbReady();
  const existing = await db
    .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
    .findOne({ id: parsed.data.connection_id }, { projection: { _id: 0 } });

  if (!existing) {
    return NextResponse.json({ error: "Connection not found" }, { status: 404 });
  }

  const userEmail = user.email.toLowerCase();
  const isPatient = existing.patient_id === user.id;
  const isMember = existing.member_id === user.id || existing.invited_email === userEmail;

  if (!isPatient && !isMember) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const nowIso = new Date().toISOString();
  const updateFields: Record<string, unknown> = { updated_at: nowIso };

  if (parsed.data.status !== undefined) {
    updateFields.status = parsed.data.status;
    if (parsed.data.status === "accepted" && isMember) {
      updateFields.member_id = user.id;
    }
  }
  if (isPatient) {
    if (parsed.data.consent_given !== undefined) {
      updateFields.consent_given = parsed.data.consent_given;
      updateFields.consent_given_at = parsed.data.consent_given ? nowIso : null;
    }
    if (parsed.data.receive_alerts !== undefined) {
      updateFields.receive_alerts = parsed.data.receive_alerts;
    }
    if (parsed.data.share_medicine_names !== undefined) {
      updateFields.share_medicine_names = parsed.data.share_medicine_names;
    }
    if (parsed.data.waiting_period_minutes !== undefined) {
      updateFields.waiting_period_minutes = parsed.data.waiting_period_minutes;
    }
    if (parsed.data.follow_up_minutes !== undefined) {
      updateFields.follow_up_minutes = parsed.data.follow_up_minutes;
    }
  }

  const updated = await db
    .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
    .findOneAndUpdate(
      { id: parsed.data.connection_id },
      { $set: updateFields },
      { returnDocument: "after", projection: { _id: 0 } }
    );

  return NextResponse.json({ connection: updated });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Connection id required" }, { status: 400 });

  const db = await getDbReady();
  const result = await db
    .collection(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
    .deleteOne({ id, patient_id: user.id });

  if (result.deletedCount === 0) {
    return NextResponse.json({ error: "Connection not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
