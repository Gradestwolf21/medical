import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady, materializeDosesForSchedules } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { scheduleSchema } from "@/lib/validations/schemas";
import type { MedicineRow, ReminderScheduleRow } from "@/types/database";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const medicineId = searchParams.get("medicineId");

  const db = await getDbReady();
  const query: Record<string, unknown> = { owner_id: user.id };
  if (medicineId) query.medicine_id = medicineId;

  const schedules = await db
    .collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
    .find(query, { projection: { _id: 0 } })
    .sort({ reminder_time: 1 })
    .toArray();

  if (schedules.length === 0) {
    return NextResponse.json({ schedules: [] });
  }

  const medIds = Array.from(new Set(schedules.map((s) => s.medicine_id)));
  const meds = await db
    .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
    .find(
      { id: { $in: medIds }, owner_id: user.id },
      { projection: { _id: 0, id: 1, name: 1, prescribed_dosage: 1, medicine_type: 1, status: 1 } }
    )
    .toArray();
  const medMap = new Map(meds.map((m) => [m.id, m]));

  const enriched = schedules.map((s) => ({
    ...s,
    medicines: medMap.get(s.medicine_id) ?? null,
  }));

  return NextResponse.json({ schedules: enriched });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = scheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid schedule payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = await getDbReady();
  const med = await db
    .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
    .findOne(
      { id: parsed.data.medicine_id, owner_id: user.id },
      { projection: { _id: 0, id: 1, dependent_id: 1 } }
    );

  if (!med) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  const normalizedTime =
    parsed.data.reminder_time.length === 5
      ? `${parsed.data.reminder_time}:00`
      : parsed.data.reminder_time;

  const nowIso = new Date().toISOString();
  const schedule: ReminderScheduleRow = {
    id: randomUUID(),
    medicine_id: parsed.data.medicine_id,
    owner_id: user.id,
    label: parsed.data.label,
    reminder_time: normalizedTime,
    repeat_mode: parsed.data.repeat_mode,
    days_of_week: parsed.data.days_of_week,
    dosage_units_per_intake: parsed.data.dosage_units_per_intake,
    start_date: parsed.data.start_date,
    end_date: parsed.data.end_date ?? null,
    timezone: parsed.data.timezone,
    is_active: parsed.data.is_active,
    created_at: nowIso,
    updated_at: nowIso,
  };

  await db
    .collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
    .insertOne({ ...schedule });

  if (schedule.is_active) {
    await materializeDosesForSchedules([schedule], 7);
  }

  return NextResponse.json({ schedule }, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const id = body?.id;
  const is_active = body?.is_active;

  if (!id || typeof is_active !== "boolean") {
    return NextResponse.json({ error: "id and boolean is_active required" }, { status: 400 });
  }

  const db = await getDbReady();
  const updated = await db
    .collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
    .findOneAndUpdate(
      { id, owner_id: user.id },
      { $set: { is_active, updated_at: new Date().toISOString() } },
      { returnDocument: "after", projection: { _id: 0 } }
    );

  if (!updated) {
    return NextResponse.json({ error: "Schedule not found" }, { status: 404 });
  }

  return NextResponse.json({ schedule: updated });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Schedule id required" }, { status: 400 });

  const db = await getDbReady();
  const result = await db
    .collection(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
    .deleteOne({ id, owner_id: user.id });

  if (result.deletedCount === 0) {
    return NextResponse.json({ error: "Schedule not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
