import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { deleteMedicineFromMongo, getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { deleteStoredFileByRef, resolveStoredFileUrl } from "@/lib/mongodb/storage";
import { medicineSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type { DoseLogRow, MedicineRow, ReminderScheduleRow } from "@/types/database";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDbReady();
  const medicine = await db
    .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
    .findOne({ id, owner_id: user.id }, { projection: { _id: 0 } });

  if (!medicine) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  const [schedules, logs] = await Promise.all([
    db
      .collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
      .find({ medicine_id: id, owner_id: user.id }, { projection: { _id: 0 } })
      .sort({ reminder_time: 1 })
      .toArray(),
    db
      .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
      .find({ medicine_id: id, owner_id: user.id }, { projection: { _id: 0 } })
      .sort({ scheduled_for: -1 })
      .limit(30)
      .toArray(),
  ]);

  return NextResponse.json({
    medicine: { ...medicine, reminder_schedules: schedules },
    signedImageUrl: resolveStoredFileUrl(medicine.image_url),
    doseLogs: logs,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`medicines:patch:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = medicineSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.ocr_extracted_text && !parsed.data.ocr_verified) {
    return NextResponse.json(
      {
        error:
          "Please confirm that you personally verified the OCR-extracted medicine details and prescribed dosage.",
      },
      { status: 400 }
    );
  }

  const db = await getDbReady();
  const updated = await db
    .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
    .findOneAndUpdate(
      { id, owner_id: user.id },
      {
        $set: {
          name: parsed.data.name,
          prescribed_dosage: parsed.data.prescribed_dosage,
          medicine_type: parsed.data.medicine_type,
          doctor_instructions: parsed.data.doctor_instructions ?? null,
          prescribed_by: parsed.data.prescribed_by ?? null,
          start_date: parsed.data.start_date,
          end_date: parsed.data.end_date ?? null,
          stock_quantity: parsed.data.stock_quantity,
          low_stock_threshold: parsed.data.low_stock_threshold,
          stock_unit: parsed.data.stock_unit,
          dependent_id: parsed.data.dependent_id ?? null,
          image_url: parsed.data.image_url ?? null,
          ocr_extracted_text: parsed.data.ocr_extracted_text ?? null,
          ocr_verified: parsed.data.ocr_verified,
          status: parsed.data.status,
          updated_at: new Date().toISOString(),
        },
      },
      { returnDocument: "after", projection: { _id: 0 } }
    );

  if (!updated) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  return NextResponse.json({ medicine: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDbReady();
  const existing = await db
    .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
    .findOne({ id, owner_id: user.id }, { projection: { _id: 0, image_url: 1 } });

  if (!existing) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  await deleteMedicineFromMongo(id, user.id);

  if (existing.image_url) {
    await deleteStoredFileByRef(existing.image_url, user.id);
  }

  return NextResponse.json({ deleted: true });
}
