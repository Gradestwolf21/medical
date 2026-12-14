import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import { resolveStoredFileUrl } from "@/lib/mongodb/storage";
import { ProfileManager } from "@/components/profile/profile-manager";
import type { ProfileRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = await getDbReady();
  const profile = await db
    .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
    .findOne({ id: user.id }, { projection: { _id: 0 } });

  if (!profile) {
    return <p className="text-sm text-rose-600">Profile record not found.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">User Profile & Privacy</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your account details, emergency contacts, language, and DPDP data controls.
        </p>
      </div>
      <ProfileManager
        initialProfile={profile}
        initialAvatarUrl={resolveStoredFileUrl(profile.avatar_url)}
      />
    </div>
  );
}
