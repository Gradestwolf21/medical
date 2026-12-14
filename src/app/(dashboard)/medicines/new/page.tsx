import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { MedicineForm } from "@/components/medicines/medicine-form";
import type { DependentRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AddMedicinePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const dependents = await db
    .collection<DependentRow>(MONGO_COLLECTIONS.DEPENDENTS)
    .find({ guardian_id: user.id }, { projection: { _id: 0 } })
    .sort({ full_name: 1 })
    .toArray();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Add Medicine</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Record your doctor&apos;s prescribed medicine, stock quantity, and optional label scan.
        </p>
      </div>
      <MedicineForm userId={user.id} dependents={dependents} />
    </div>
  );
}
