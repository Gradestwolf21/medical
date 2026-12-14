import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import {
  enrichDoseLogs,
  getDbReady,
  materializeDosesForOwner,
} from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import type { DoseLogRow } from "@/types/database";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const status = searchParams.get("status");

  await materializeDosesForOwner(user.id, 7);

  const db = await getDbReady();
  const query: Record<string, unknown> = { owner_id: user.id };
  if (from || to) {
    const range: Record<string, string> = {};
    if (from) range.$gte = from;
    if (to) range.$lte = to;
    query.scheduled_for = range;
  }
  if (status && status !== "all") {
    query.status = status;
  }

  const rawDoses = await db
    .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
    .find(query, { projection: { _id: 0 } })
    .sort({ scheduled_for: 1 })
    .toArray();

  const doses = await enrichDoseLogs(rawDoses);
  return NextResponse.json({ doses });
}
