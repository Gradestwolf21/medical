import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getDbReady } from "@/lib/mongodb/repositories";
import { MONGO_COLLECTIONS } from "@/lib/mongodb/schema";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  BUCKET_MAX_BYTES,
  deleteStoredFileByRef,
  resolveStoredFileUrl,
  saveStoredFile,
  type StorageBucket,
} from "@/lib/mongodb/storage";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type { ProfileRow } from "@/types/database";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`files:upload:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many uploads" }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }

  const file = formData.get("file");
  const bucketRaw = formData.get("bucket");
  const bucket: StorageBucket =
    bucketRaw === "avatars" || bucketRaw === "medicine-images" ? bucketRaw : "medicine-images";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Image file is required" }, { status: 400 });
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, and WebP images are supported." },
      { status: 400 }
    );
  }

  const maxBytes = BUCKET_MAX_BYTES[bucket];
  if (file.size > maxBytes) {
    return NextResponse.json(
      { error: `File exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).` },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const saved = await saveStoredFile({
    ownerId: user.id,
    bucket,
    filename: file.name || `${bucket}.jpg`,
    contentType: file.type,
    buffer: Buffer.from(arrayBuffer),
  });

  const url = resolveStoredFileUrl(saved.id)!;

  if (bucket === "avatars") {
    const db = await getDbReady();
    const prevProfile = await db
      .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
      .findOne({ id: user.id }, { projection: { _id: 0, avatar_url: 1 } });

    await db
      .collection<ProfileRow>(MONGO_COLLECTIONS.PROFILES)
      .updateOne(
        { id: user.id },
        { $set: { avatar_url: url, updated_at: new Date().toISOString() } }
      );

    if (prevProfile?.avatar_url) {
      await deleteStoredFileByRef(prevProfile.avatar_url, user.id);
    }
  }

  return NextResponse.json({ fileId: saved.id, url }, { status: 201 });
}
