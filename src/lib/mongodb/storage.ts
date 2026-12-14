import { randomUUID } from "node:crypto";
import { getMongoDb } from "./client";
import { ensureMongoIndexes, MONGO_COLLECTIONS } from "./schema";

export type StorageBucket = "avatars" | "medicine-images";

export interface StoredFileDoc {
  id: string;
  owner_id: string;
  bucket: StorageBucket;
  filename: string;
  content_type: string;
  size: number;
  data_base64: string;
  created_at: string;
}

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const BUCKET_MAX_BYTES: Record<StorageBucket, number> = {
  avatars: 5 * 1024 * 1024,
  "medicine-images": 10 * 1024 * 1024,
};

export function resolveStoredFileUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith("/api/files/") || value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  return `/api/files/${value}`;
}

export function extractStoredFileId(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith("/api/files/")) {
    return value.slice("/api/files/".length) || null;
  }
  if (!value.includes("/") && !value.startsWith("http")) {
    return value;
  }
  return null;
}

export async function saveStoredFile(params: {
  ownerId: string;
  bucket: StorageBucket;
  filename: string;
  contentType: string;
  buffer: Buffer;
}): Promise<StoredFileDoc> {
  await ensureMongoIndexes();
  const db = await getMongoDb();

  const doc: StoredFileDoc = {
    id: randomUUID(),
    owner_id: params.ownerId,
    bucket: params.bucket,
    filename: params.filename,
    content_type: params.contentType,
    size: params.buffer.length,
    data_base64: params.buffer.toString("base64"),
    created_at: new Date().toISOString(),
  };

  await db.collection<StoredFileDoc>(MONGO_COLLECTIONS.STORED_FILES).insertOne(doc);
  return doc;
}

export async function getStoredFileForOwner(
  fileId: string,
  ownerId: string
): Promise<StoredFileDoc | null> {
  await ensureMongoIndexes();
  const db = await getMongoDb();
  return db
    .collection<StoredFileDoc>(MONGO_COLLECTIONS.STORED_FILES)
    .findOne({ id: fileId, owner_id: ownerId }, { projection: { _id: 0 } });
}

export async function deleteStoredFileByRef(
  value: string | null | undefined,
  ownerId: string
): Promise<void> {
  const fileId = extractStoredFileId(value);
  if (!fileId) return;
  await ensureMongoIndexes();
  const db = await getMongoDb();
  await db
    .collection(MONGO_COLLECTIONS.STORED_FILES)
    .deleteOne({ id: fileId, owner_id: ownerId });
}
