import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { attachPatientsToConnections, getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { FamilyMembersClient } from "@/components/family/family-members-client";
import type { DependentRow, FamilyConnectionRow, ProfileRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function FamilyMembersPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const profile = await db
    .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
    .findOne({ id: user.id }, { projection: { _id: 0, email: 1 } });

  const userEmail = (profile?.email ?? user.email).toLowerCase();

  const [outgoing, incomingRaw, dependents] = await Promise.all([
    db
      .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .find({ patient_id: user.id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .toArray(),
    db
      .collection<FamilyConnectionRow>(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .find(
        {
          patient_id: { $ne: user.id },
          $or: [{ member_id: user.id }, { invited_email: userEmail }],
        },
        { projection: { _id: 0 } }
      )
      .sort({ created_at: -1 })
      .toArray(),
    db
      .collection<DependentRow>(MONGO_COLLECTIONS.DEPENDENTS)
      .find({ guardian_id: user.id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .toArray(),
  ]);

  const incoming = await attachPatientsToConnections(incomingRaw);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Family Members & Caregivers</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Connect trusted supporters, configure escalation wait times, and manage guardian child
          accounts.
        </p>
      </div>
      <FamilyMembersClient
        initialOutgoing={outgoing}
        initialIncoming={incoming as never[]}
        initialDependents={dependents}
      />
    </div>
  );
}
