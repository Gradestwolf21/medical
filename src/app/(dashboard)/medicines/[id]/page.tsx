import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { resolveStoredFileUrl } from "@/lib/mongodb/storage";
import { MedicineDetailClient } from "@/components/medicines/medicine-detail-client";
import type {
  DependentRow,
  DoseLogRow,
  MedicineRow,
  ProfileRow,
  ReminderScheduleRow,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MedicineDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const [medicine, schedules, doseLogs, dependents, profile] = await Promise.all([
    db
      .collection<MedicineRow>(MONGO_COLLECTIONS.MEDICINES)
      .findOne({ id, owner_id: user.id }, { projection: { _id: 0 } }),
    db
      .collection<ReminderScheduleRow>(MONGO_COLLECTIONS.REMINDER_SCHEDULES)
      .find({ medicine_id: id, owner_id: user.id }, { projection: { _id: 0 } })
      .sort({ reminder_time: 1 })
      .toArray(),
    db
      .collection<DoseLogRow>(MONGO_COLLECTIONS.DOSE_LOGS)
      .find({ medicine_id: id, owner_id: user.id }, { projection: { _id: 0 } })
      .sort({ scheduled_for: -1 })
      .limit(20)
      .toArray(),
    db
      .collection<DependentRow>(MONGO_COLLECTIONS.DEPENDENTS)
      .find({ guardian_id: user.id }, { projection: { _id: 0 } })
      .toArray(),
    db
      .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
      .findOne({ id: user.id }, { projection: { _id: 0, timezone: 1 } }),
  ]);

  if (!medicine) notFound();

  return (
    <MedicineDetailClient
      userId={user.id}
      timezone={profile?.timezone || "Asia/Kolkata"}
      medicine={medicine}
      signedImageUrl={resolveStoredFileUrl(medicine.image_url)}
      schedules={schedules}
      doseLogs={doseLogs}
      dependents={dependents}
    />
  );
}
