import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getMedicinesWithSchedules } from "@/lib/mongodb/repositories";
import { MedicineListClient } from "@/components/medicines/medicine-list-client";

export const dynamic = "force-dynamic";

export default async function MedicinesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const medicines = await getMedicinesWithSchedules(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Medicines</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your active prescriptions, stock levels, and completed courses.
        </p>
      </div>
      <MedicineListClient medicines={medicines} />
    </div>
  );
}
