import { afterEach, describe, expect, it } from "vitest";
import {
  checkMongoConnection,
  getMongoDatabaseName,
  isMongoConfigured,
} from "@/lib/mongodb/client";

describe("MongoDB Client Configuration", () => {
  const originalUri = process.env.MONGODB_URI;
  const originalDb = process.env.MONGODB_DB_NAME;

  afterEach(() => {
    if (originalUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = originalUri;

    if (originalDb === undefined) delete process.env.MONGODB_DB_NAME;
    else process.env.MONGODB_DB_NAME = originalDb;
  });

  it("detects unconfigured or placeholder MONGODB_URI safely", () => {
    delete process.env.MONGODB_URI;
    expect(isMongoConfigured()).toBe(false);

    process.env.MONGODB_URI = "mongodb+srv://<username>:<password>@cluster.mongodb.net";
    expect(isMongoConfigured()).toBe(false);
  });

  it("accepts valid mongodb+srv URI and uses medicare default DB", () => {
    delete process.env.MONGODB_DB_NAME;
    process.env.MONGODB_URI = "mongodb+srv://user:pass@example.mongodb.net/?appName=MediCare";
    expect(isMongoConfigured()).toBe(true);
    expect(getMongoDatabaseName()).toBe("medicare");
  });

  it("returns structured error from checkMongoConnection when unconfigured", async () => {
    delete process.env.MONGODB_URI;
    const status = await checkMongoConnection();
    expect(status.configured).toBe(false);
    expect(status.connected).toBe(false);
  });
});
