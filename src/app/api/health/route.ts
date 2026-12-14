import { NextResponse } from "next/server";
import { checkMongoConnection } from "@/lib/mongodb/client";
import { ensureMongoIndexes } from "@/lib/mongodb/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureMongoIndexes();
  } catch {
    // Reported below by checkMongoConnection()
  }

  const mongodb = await checkMongoConnection();

  return NextResponse.json({
    ok: mongodb.connected,
    service: "medicare-platform",
    authMode: "mongodb-session",
    databases: {
      mongodb,
    },
    timestamp: new Date().toISOString(),
  });
}
