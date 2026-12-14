import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { dependentSchema } from "@/lib/validations/schemas";
import type { ConsentRecordRow, DependentRow } from "@/types/database";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDbReady();
  const dependents = await db
    .collection<DependentRow>(MONGO_COLLECTIONS.DEPENDENTS)
    .find({ guardian_id: user.id }, { projection: { _id: 0 } })
    .sort({ created_at: -1 })
    .toArray();

  return NextResponse.json({ dependents });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = dependentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = await getDbReady();
  const nowIso = new Date().toISOString();

  const consent: ConsentRecordRow = {
    id: randomUUID(),
    user_id: user.id,
    consent_type: "parental_guardian",
    granted: parsed.data.parental_consent,
    purpose: `Guardian management for dependent ${parsed.data.full_name}`,
    created_at: nowIso,
  };

  const dependent: DependentRow = {
    id: randomUUID(),
    guardian_id: user.id,
    full_name: parsed.data.full_name,
    date_of_birth: parsed.data.date_of_birth,
    relationship: parsed.data.relationship,
    parental_consent_at: nowIso,
    notes: parsed.data.notes ?? null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  await Promise.all([
    db.collection<ConsentRecordRow>(MONGO_COLLECTIONS.CONSENT_RECORDS).insertOne(consent),
    db.collection<DependentRow>(MONGO_COLLECTIONS.DEPENDENTS).insertOne({ ...dependent }),
  ]);

  return NextResponse.json({ dependent }, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Dependent id required" }, { status: 400 });

  const db = await getDbReady();
  const result = await db
    .collection(MONGO_COLLECTIONS.DEPENDENTS)
    .deleteOne({ id, guardian_id: user.id });

  if (result.deletedCount === 0) {
    return NextResponse.json({ error: "Dependent not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
