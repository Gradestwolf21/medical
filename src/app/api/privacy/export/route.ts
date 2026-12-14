import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`privacy:export:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many export requests" }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDbReady();
  const [
    profile,
    dependents,
    medicines,
    reminderSchedules,
    doseLogs,
    familyConnections,
    notificationPreferences,
    consentRecords,
  ] = await Promise.all([
    db.collection(MONGO_COLLECTIONS.PROFILES).findOne({ id: user.id }, { projection: { _id: 0 } }),
    db
      .collection(MONGO_COLLECTIONS.DEPENDENTS)
      .find({ guardian_id: user.id }, { projection: { _id: 0 } })
      .toArray(),
    db
      .collection(MONGO_COLLECTIONS.MEDICINES)
      .find({ owner_id: user.id }, { projection: { _id: 0 } })
      .toArray(),
    db
      .collection(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
      .find({ owner_id: user.id }, { projection: { _id: 0 } })
      .toArray(),
    db
      .collection(MONGO_COLLECTIONS.DOSE_LOGS)
      .find({ owner_id: user.id }, { projection: { _id: 0 } })
      .toArray(),
    db
      .collection(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .find({ patient_id: user.id }, { projection: { _id: 0 } })
      .toArray(),
    db
      .collection(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
      .findOne({ user_id: user.id }, { projection: { _id: 0 } }),
    db
      .collection(MONGO_COLLECTIONS.CONSENT_RECORDS)
      .find({ user_id: user.id }, { projection: { _id: 0 } })
      .toArray(),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    framework: "India DPDP Personal Data Export",
    profile,
    dependents,
    medicines,
    reminderSchedules,
    doseLogs,
    familyConnections,
    notificationPreferences,
    consentRecords,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="medicare-personal-data-export.json"`,
    },
  });
}
