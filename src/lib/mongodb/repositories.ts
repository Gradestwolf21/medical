import { randomUUID } from "node:crypto";
import { getMongoDb, isMongoConfigured } from "./client";
import { ensureMongoIndexes, MONGO_COLLECTIONS } from "./schema";
import { generateOccurrencesForSchedule } from "@/lib/reminders/scheduler";
import type {
  DependentRow,
  DoseLogRow,
  FamilyConnectionRow,
  MedicineRow,
  NotificationPreferencesRow,
  ProfileRow,
  ReminderScheduleRow,
} from "@/types/database";
import type { DoseLogWithMedicine, MedicineWithSchedules } from "@/types/domain";

export async function getDbReady() {
  await ensureMongoIndexes();
  return getMongoDb();
}

async function withMongo<T>(
  fn: (db: Awaited<ReturnType<typeof getMongoDb>>) => Promise<T>
): Promise<T | null> {
  if (!isMongoConfigured()) return null;
  try {
    await ensureMongoIndexes();
    const db = await getMongoDb();
    return await fn(db);
  } catch (err) {
    console.error("[MongoDB sync error]", err instanceof Error ? err.message : err);
    return null;
  }
}

export async function syncProfileToMongo(profile: ProfileRow) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.PROFILES)
      .updateOne({ id: profile.id }, { $set: profile }, { upsert: true })
  );
}

export async function syncMedicineToMongo(medicine: MedicineRow) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.MEDICINES)
      .updateOne({ id: medicine.id }, { $set: medicine }, { upsert: true })
  );
}

export async function deleteMedicineFromMongo(medicineId: string, ownerId: string) {
  return withMongo(async (db) => {
    await db
      .collection(MONGO_COLLECTIONS.MEDICINES)
      .deleteOne({ id: medicineId, owner_id: ownerId });
    await db
      .collection(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
      .deleteMany({ medicine_id: medicineId, owner_id: ownerId });
    await db
      .collection(MONGO_COLLECTIONS.DOSE_LOGS)
      .deleteMany({ medicine_id: medicineId, owner_id: ownerId });
  });
}

export async function syncScheduleToMongo(schedule: ReminderScheduleRow) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
      .updateOne({ id: schedule.id }, { $set: schedule }, { upsert: true })
  );
}

export async function deleteScheduleFromMongo(scheduleId: string, ownerId: string) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
      .deleteOne({ id: scheduleId, owner_id: ownerId })
  );
}

export async function syncDoseToMongo(dose: DoseLogRow) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.DOSE_LOGS)
      .updateOne({ id: dose.id }, { $set: dose }, { upsert: true })
  );
}

export async function syncFamilyConnectionToMongo(conn: FamilyConnectionRow) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .updateOne({ id: conn.id }, { $set: conn }, { upsert: true })
  );
}

export async function deleteFamilyConnectionFromMongo(connId: string, patientId: string) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .deleteOne({ id: connId, patient_id: patientId })
  );
}

export async function syncDependentToMongo(dep: DependentRow) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.DEPENDENTS)
      .updateOne({ id: dep.id }, { $set: dep }, { upsert: true })
  );
}

export async function deleteDependentFromMongo(depId: string, guardianId: string) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.DEPENDENTS)
      .deleteOne({ id: depId, guardian_id: guardianId })
  );
}

export async function syncNotificationPrefsToMongo(prefs: NotificationPreferencesRow) {
  return withMongo((db) =>
    db
      .collection(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
      .updateOne({ user_id: prefs.user_id }, { $set: prefs }, { upsert: true })
  );
}

export async function purgeUserFromMongo(userId: string) {
  return withMongo(async (db) => {
    await Promise.all([
      db.collection(MONGO_COLLECTIONS.USERS).deleteMany({ id: userId }),
      db.collection(MONGO_COLLECTIONS.PASSWORD_RESET_TOKENS).deleteMany({ user_id: userId }),
      db.collection(MONGO_COLLECTIONS.STORED_FILES).deleteMany({ owner_id: userId }),
      db.collection(MONGO_COLLECTIONS.PROFILES).deleteMany({ id: userId }),
      db.collection(MONGO_COLLECTIONS.DEPENDENTS).deleteMany({ guardian_id: userId }),
      db.collection(MONGO_COLLECTIONS.MEDICINES).deleteMany({ owner_id: userId }),
      db.collection(MONGO_COLLECTIONS.REMINDER_SCHEDULES).deleteMany({ owner_id: userId }),
      db.collection(MONGO_COLLECTIONS.DOSE_LOGS).deleteMany({ owner_id: userId }),
      db
        .collection(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
        .deleteMany({ $or: [{ patient_id: userId }, { member_id: userId }] }),
      db.collection(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES).deleteMany({ user_id: userId }),
      db.collection(MONGO_COLLECTIONS.PUSH_SUBSCRIPTIONS).deleteMany({ user_id: userId }),
      db.collection(MONGO_COLLECTIONS.NOTIFICATION_LOGS).deleteMany({ recipient_id: userId }),
      db.collection(MONGO_COLLECTIONS.CONSENT_RECORDS).deleteMany({ user_id: userId }),
    ]);
  });
}

export async function getMedicinesWithSchedules(
  ownerId: string,
  filters?: { status?: string | null; type?: string | null; q?: string | null }
): Promise<MedicineWithSchedules[]> {
  const db = await getDbReady();
  const query: Record<string, unknown> = { owner_id: ownerId };
  if (filters?.status && filters.status !== "all") {
    query.status = filters.status;
  }
  if (filters?.type && filters.type !== "all") {
    query.medicine_type = filters.type;
  }
  if (filters?.q) {
    const escaped = filters.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.name = { $regex: escaped, $options: "i" };
  }

  const medicines = await db
    .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
    .find(query, { projection: { _id: 0 } })
    .sort({ created_at: -1 })
    .toArray();

  if (medicines.length === 0) return [];

  const medIds = medicines.map((m) => m.id);
  const schedules = await db
    .collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
    .find({ owner_id: ownerId, medicine_id: { $in: medIds } }, { projection: { _id: 0 } })
    .sort({ reminder_time: 1 })
    .toArray();

  const schedByMed = new Map<string, ReminderScheduleRow[]>();
  for (const s of schedules) {
    const list = schedByMed.get(s.medicine_id) ?? [];
    list.push(s);
    schedByMed.set(s.medicine_id, list);
  }

  return medicines.map((med) => ({
    ...med,
    reminder_schedules: schedByMed.get(med.id) ?? [],
  }));
}

export async function materializeDosesForSchedules(
  schedules: ReminderScheduleRow[],
  daysAhead: number,
  now = new Date()
): Promise<void> {
  if (schedules.length === 0) return;
  const db = await getDbReady();

  const medIds = Array.from(new Set(schedules.map((s) => s.medicine_id)));
  const activeMeds = await db
    .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
    .find({ id: { $in: medIds }, status: "active" }, { projection: { _id: 0, id: 1, dependent_id: 1 } })
    .toArray();

  const medMap = new Map(activeMeds.map((m) => [m.id, m]));
  const ops: Array<{
    updateOne: {
      filter: { schedule_id: string; scheduled_for: string };
      update: { $setOnInsert: DoseLogRow };
      upsert: true;
    };
  }> = [];

  const nowIso = now.toISOString();
  for (const sched of schedules) {
    const med = medMap.get(sched.medicine_id);
    if (!med) continue;
    const occs = generateOccurrencesForSchedule(sched, now, daysAhead);
    for (const occ of occs) {
      ops.push({
        updateOne: {
          filter: { schedule_id: sched.id, scheduled_for: occ.scheduledForUtc },
          update: {
            $setOnInsert: {
              id: randomUUID(),
              schedule_id: sched.id,
              medicine_id: sched.medicine_id,
              owner_id: sched.owner_id,
              dependent_id: med.dependent_id ?? null,
              scheduled_for: occ.scheduledForUtc,
              status: "pending",
              snoozed_until: null,
              confirmed_at: null,
              follow_up_sent_at: null,
              family_escalated_at: null,
              notes: null,
              created_at: nowIso,
              updated_at: nowIso,
            },
          },
          upsert: true,
        },
      });
    }
  }

  if (ops.length > 0) {
    await db.collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS).bulkWrite(ops, { ordered: false });
  }
}

export async function materializeDosesForOwner(
  ownerId: string,
  daysAhead: number,
  now = new Date()
): Promise<void> {
  const db = await getDbReady();
  const activeSchedules = await db
    .collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
    .find({ owner_id: ownerId, is_active: true }, { projection: { _id: 0 } })
    .toArray();
  await materializeDosesForSchedules(activeSchedules, daysAhead, now);
}

export async function materializeDosesForAllActive(
  daysAhead: number,
  now = new Date()
): Promise<void> {
  const db = await getDbReady();
  const activeSchedules = await db
    .collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
    .find({ is_active: true }, { projection: { _id: 0 } })
    .toArray();
  await materializeDosesForSchedules(activeSchedules, daysAhead, now);
}

export async function enrichDoseLogs(doses: DoseLogRow[]): Promise<DoseLogWithMedicine[]> {
  if (doses.length === 0) return [];
  const db = await getDbReady();

  const medIds = Array.from(new Set(doses.map((d) => d.medicine_id)));
  const schedIds = Array.from(new Set(doses.map((d) => d.schedule_id)));

  const [meds, scheds] = await Promise.all([
    db
      .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
      .find(
        { id: { $in: medIds } },
        {
          projection: {
            _id: 0,
            id: 1,
            name: 1,
            prescribed_dosage: 1,
            medicine_type: 1,
            stock_quantity: 1,
            stock_unit: 1,
            low_stock_threshold: 1,
          },
        }
      )
      .toArray(),
    db
      .collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
      .find(
        { id: { $in: schedIds } },
        {
          projection: {
            _id: 0,
            id: 1,
            label: 1,
            reminder_time: 1,
            dosage_units_per_intake: 1,
          },
        }
      )
      .toArray(),
  ]);

  const medMap = new Map(meds.map((m) => [m.id, m]));
  const schedMap = new Map(scheds.map((s) => [s.id, s]));

  return doses.map((d) => ({
    ...d,
    medicines: medMap.get(d.medicine_id) ?? null,
    reminder_schedules: schedMap.get(d.schedule_id) ?? null,
  }));
}

export async function confirmDoseActionInMongo(params: {
  doseId: string;
  ownerId: string;
  action: "taken" | "snoozed" | "skipped";
  snoozeMinutes?: number;
  notes?: string | null;
}): Promise<{
  dose: DoseLogRow;
  remaining_stock?: number;
  low_stock?: boolean;
}> {
  const db = await getDbReady();
  const doseCol = db.collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS);
  const medCol = db.collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES);
  const schedCol = db.collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES);

  const existingDose = await doseCol.findOne(
    { id: params.doseId, owner_id: params.ownerId },
    { projection: { _id: 0 } }
  );

  if (!existingDose) {
    throw new Error("Dose log not found or unauthorized");
  }

  const now = new Date();
  const nowIso = now.toISOString();

  if (params.action === "taken") {
    const med = await medCol.findOne({ id: existingDose.medicine_id }, { projection: { _id: 0 } });
    let newStock = med?.stock_quantity ?? 0;

    if (existingDose.status !== "taken" && med) {
      const sched = await schedCol.findOne(
        { id: existingDose.schedule_id },
        { projection: { _id: 0, dosage_units_per_intake: 1 } }
      );
      const decrement = sched?.dosage_units_per_intake ?? 1;
      newStock = Math.max(0, (med.stock_quantity ?? 0) - decrement);

      await medCol.updateOne(
        { id: med.id },
        { $set: { stock_quantity: newStock, updated_at: nowIso } }
      );
    }

    const updatedDose = await doseCol.findOneAndUpdate(
      { id: params.doseId, owner_id: params.ownerId },
      {
        $set: {
          status: "taken",
          confirmed_at: nowIso,
          snoozed_until: null,
          notes: params.notes ?? existingDose.notes ?? null,
          updated_at: nowIso,
        },
      },
      { returnDocument: "after", projection: { _id: 0 } }
    );

    if (!updatedDose) {
      throw new Error("Failed to confirm dose");
    }

    return {
      dose: updatedDose,
      remaining_stock: newStock,
      low_stock: newStock <= (med?.low_stock_threshold ?? 5),
    };
  }

  if (params.action === "snoozed") {
    const mins = Math.max(5, Math.min(120, params.snoozeMinutes ?? 15));
    const snoozedUntil = new Date(now.getTime() + mins * 60_000).toISOString();

    const updatedDose = await doseCol.findOneAndUpdate(
      { id: params.doseId, owner_id: params.ownerId },
      {
        $set: {
          status: "snoozed",
          snoozed_until: snoozedUntil,
          notes: params.notes ?? existingDose.notes ?? null,
          updated_at: nowIso,
        },
      },
      { returnDocument: "after", projection: { _id: 0 } }
    );

    if (!updatedDose) throw new Error("Failed to snooze dose");
    return { dose: updatedDose };
  }

  const updatedDose = await doseCol.findOneAndUpdate(
    { id: params.doseId, owner_id: params.ownerId },
    {
      $set: {
        status: "skipped",
        confirmed_at: nowIso,
        snoozed_until: null,
        notes: params.notes ?? existingDose.notes ?? null,
        updated_at: nowIso,
      },
    },
    { returnDocument: "after", projection: { _id: 0 } }
  );

  if (!updatedDose) throw new Error("Failed to skip dose");
  return { dose: updatedDose };
}

export async function attachPatientsToConnections(
  connections: FamilyConnectionRow[]
): Promise<
  Array<
    FamilyConnectionRow & {
      patient: Pick<ProfileRow, "id" | "full_name" | "email" | "timezone"> | null;
    }
  >
> {
  if (connections.length === 0) return [];
  const db = await getDbReady();
  const patientIds = Array.from(new Set(connections.map((c) => c.patient_id)));
  const profiles = await db
    .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
    .find(
      { id: { $in: patientIds } },
      { projection: { _id: 0, id: 1, full_name: 1, email: 1, timezone: 1 } }
    )
    .toArray();
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  return connections.map((c) => ({
    ...c,
    patient: profileMap.get(c.patient_id) ?? null,
  }));
}
