import { MongoClient, type Db } from "mongodb";

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

export function isMongoConfigured(): boolean {
  const uri = process.env.MONGODB_URI;
  return Boolean(
    uri &&
      !uri.includes("<username>") &&
      !uri.includes("<password>") &&
      (uri.startsWith("mongodb://") || uri.startsWith("mongodb+srv://"))
  );
}

export function getMongoDatabaseName(): string {
  return process.env.MONGODB_DB_NAME || "medicare";
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!isMongoConfigured()) {
    throw new Error("MONGODB_URI environment variable is not configured.");
  }

  const uri = process.env.MONGODB_URI!;

  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
      autoSelectFamily: false,
    });
    globalThis._mongoClientPromise = client.connect();
  }

  return globalThis._mongoClientPromise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(getMongoDatabaseName());
}

export async function checkMongoConnection(): Promise<{
  configured: boolean;
  connected: boolean;
  database: string;
  latencyMs?: number;
  collections?: string[];
  error?: string;
}> {
  const dbName = getMongoDatabaseName();
  if (!isMongoConfigured()) {
    return {
      configured: false,
      connected: false,
      database: dbName,
      error: "MONGODB_URI is not configured.",
    };
  }

  const startedAt = Date.now();
  try {
    const db = await getMongoDb();
    await db.command({ ping: 1 });
    const cols = await db.listCollections().toArray();
    return {
      configured: true,
      connected: true,
      database: db.databaseName,
      latencyMs: Date.now() - startedAt,
      collections: cols.map((c) => c.name).sort(),
    };
  } catch (err) {
    // Reset cached promise on failed connect so subsequent calls can retry
    globalThis._mongoClientPromise = undefined;
    return {
      configured: true,
      connected: false,
      database: dbName,
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : "Failed to connect to MongoDB",
    };
  }
}
