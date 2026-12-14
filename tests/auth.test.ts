import { describe, expect, it } from "vitest";
import { hashOpaqueToken, hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSessionToken, verifySessionToken } from "@/lib/auth/token";
import { extractStoredFileId, resolveStoredFileUrl } from "@/lib/mongodb/storage";

describe("Authentication & Session Helpers", () => {
  it("hashes and verifies passwords with scrypt safely", async () => {
    const hash = await hashPassword("MediCare2026");
    expect(hash).toContain(":");
    expect(await verifyPassword("MediCare2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
    expect(await verifyPassword("MediCare2026", "malformed")).toBe(false);
  });

  it("creates and verifies signed HMAC session tokens", async () => {
    const token = await createSessionToken({
      sub: "11111111-1111-4111-8111-111111111111",
      email: "user@example.com",
      role: "individual",
    });

    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.sub).toBe("11111111-1111-4111-8111-111111111111");
    expect(verified?.email).toBe("user@example.com");
    expect(verified?.role).toBe("individual");

    const tampered = `${token.slice(0, -4)}aaaa`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });

  it("rejects expired session tokens", async () => {
    const expired = await createSessionToken(
      {
        sub: "11111111-1111-4111-8111-111111111111",
        email: "user@example.com",
        role: "caregiver",
      },
      -10
    );
    expect(await verifySessionToken(expired)).toBeNull();
  });

  it("hashes opaque reset tokens deterministically", () => {
    const a = hashOpaqueToken("sample-reset-token");
    const b = hashOpaqueToken("sample-reset-token");
    const c = hashOpaqueToken("different-token");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toHaveLength(64);
  });

  it("resolves and extracts stored file URLs cleanly", () => {
    expect(resolveStoredFileUrl(null)).toBeNull();
    expect(resolveStoredFileUrl("abc-123")).toBe("/api/files/abc-123");
    expect(resolveStoredFileUrl("/api/files/abc-123")).toBe("/api/files/abc-123");
    expect(extractStoredFileId("/api/files/abc-123")).toBe("abc-123");
    expect(extractStoredFileId("abc-123")).toBe("abc-123");
  });
});
