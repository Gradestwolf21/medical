import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady, getMedicinesWithSchedules } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { medicineSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type { MedicineRow } from "@/types/database";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`medicines:get:${ip}`, 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const type = searchParams.get("type");
  const q = searchParams.get("q")?.trim();

  const medicines = await getMedicinesWithSchedules(user.id, { status, type, q });
  return NextResponse.json({ medicines });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`medicines:post:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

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

  // If OCR text was extracted, enforce user confirmation before saving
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

  if (parsed.data.dependent_id) {
    const dep = await db
      .collection(MONGO_COLLECTIONS.DEPENDENTS)
      .findOne({ id: parsed.data.dependent_id, guardian_id: user.id }, { projection: { _id: 1 } });
    if (!dep) {
      return NextResponse.json({ error: "Dependent profile not found" }, { status: 404 });
    }
  }

  const nowIso = new Date().toISOString();
  const created: MedicineRow = {
    id: randomUUID(),
    owner_id: user.id,
    dependent_id: parsed.data.dependent_id ?? null,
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
    image_url: parsed.data.image_url ?? null,
    ocr_extracted_text: parsed.data.ocr_extracted_text ?? null,
    ocr_verified: parsed.data.ocr_verified,
    status: parsed.data.status,
    created_at: nowIso,
    updated_at: nowIso,
  };

  await db.collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES).insertOne({ ...created });
  return NextResponse.json({ medicine: created }, { status: 201 });
}
