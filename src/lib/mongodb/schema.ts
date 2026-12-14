import { getMongoDb, isMongoConfigured } from "./client";

let indexesInitialized = false;

export const MONGO_COLLECTIONS = {
  USERS: "users",
  PASSWORD_RESET_TOKENS: "password_reset_tokens",
  STORED_FILES: "stored_files",
  PROFILES: "profiles",
  DEPENDENTS: "dependents",
  MEDICINES: "medicines",
  REMINDER_SCHEDULES: "reminder_schedules",
  DOSE_LOGS: "dose_logs",
  FAMILY_CONNECTIONS: "family_connections",
  NOTIFICATION_PREFERENCES: "notification_preferences",
  PUSH_SUBSCRIPTIONS: "push_subscriptions",
  NOTIFICATION_LOGS: "notification_logs",
  CONSENT_RECORDS: "consent_records",
} as const;

export async function ensureMongoIndexes(): Promise<void> {
  if (!isMongoConfigured() || indexesInitialized) return;

  const db = await getMongoDb();

  await Promise.all([
    db.collection(MONGO_COLLECTIONS.USERS).createIndex({ id: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.USERS).createIndex({ email: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.PASSWORD_RESET_TOKENS).createIndex({ id: 1 }, { unique: true }),
    db
      .collection(MONGO_COLLECTIONS.PASSWORD_RESET_TOKENS)
      .createIndex({ token_hash: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.PASSWORD_RESET_TOKENS).createIndex({ user_id: 1 }),
    db.collection(MONGO_COLLECTIONS.STORED_FILES).createIndex({ id: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.STORED_FILES).createIndex({ owner_id: 1, bucket: 1 }),
    db.collection(MONGO_COLLECTIONS.PROFILES).createIndex({ id: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.PROFILES).createIndex({ email: 1 }),
    db.collection(MONGO_COLLECTIONS.DEPENDENTS).createIndex({ id: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.DEPENDENTS).createIndex({ guardian_id: 1 }),
    db.collection(MONGO_COLLECTIONS.MEDICINES).createIndex({ id: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.MEDICINES).createIndex({ owner_id: 1, status: 1 }),
    db.collection(MONGO_COLLECTIONS.REMINDER_SCHEDULES).createIndex({ id: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.REMINDER_SCHEDULES).createIndex({ owner_id: 1, is_active: 1 }),
    db.collection(MONGO_COLLECTIONS.DOSE_LOGS).createIndex({ id: 1 }, { unique: true }),
    db
      .collection(MONGO_COLLECTIONS.DOSE_LOGS)
      .createIndex({ schedule_id: 1, scheduled_for: 1 }, { unique: true }),
    db
      .collection(MONGO_COLLECTIONS.DOSE_LOGS)
      .createIndex({ owner_id: 1, scheduled_for: -1 }),
    db.collection(MONGO_COLLECTIONS.FAMILY_CONNECTIONS).createIndex({ id: 1 }, { unique: true }),
    db
      .collection(MONGO_COLLECTIONS.FAMILY_CONNECTIONS)
      .createIndex({ patient_id: 1, invited_email: 1 }, { unique: true }),
    db
      .collection(MONGO_COLLECTIONS.NOTIFICATION_PREFERENCES)
      .createIndex({ user_id: 1 }, { unique: true }),
    db
      .collection(MONGO_COLLECTIONS.PUSH_SUBSCRIPTIONS)
      .createIndex({ endpoint: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.PUSH_SUBSCRIPTIONS).createIndex({ user_id: 1 }),
    db.collection(MONGO_COLLECTIONS.NOTIFICATION_LOGS).createIndex({ id: 1 }, { unique: true }),
    db
      .collection(MONGO_COLLECTIONS.NOTIFICATION_LOGS)
      .createIndex({ dedupe_key: 1 }, { unique: true, sparse: true }),
    db
      .collection(MONGO_COLLECTIONS.NOTIFICATION_LOGS)
      .createIndex({ recipient_id: 1, created_at: -1 }),
    db.collection(MONGO_COLLECTIONS.CONSENT_RECORDS).createIndex({ id: 1 }, { unique: true }),
    db
      .collection(MONGO_COLLECTIONS.CONSENT_RECORDS)
      .createIndex({ user_id: 1, created_at: -1 }),
  ]);

  indexesInitialized = true;
}
