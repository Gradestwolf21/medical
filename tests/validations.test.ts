import { describe, expect, it } from "vitest";
import {
  dependentSchema,
  familyInviteSchema,
  medicineSchema,
  registerSchema,
  scheduleSchema,
} from "@/lib/validations/schemas";

describe("Validation Schemas & Consent Guards", () => {
  it("requires explicit DPDP consent during registration", () => {
    const res = registerSchema.safeParse({
      fullName: "Aarav Sharma",
      email: "aarav@example.com",
      password: "Password1",
      confirmPassword: "Password1",
      role: "individual",
      timezone: "Asia/Kolkata",
      dpdpConsent: false,
    });
    expect(res.success).toBe(false);
  });

  it("accepts valid registration with DPDP consent", () => {
    const res = registerSchema.safeParse({
      fullName: "Aarav Sharma",
      email: "aarav@example.com",
      password: "Password1",
      confirmPassword: "Password1",
      role: "caregiver",
      timezone: "Asia/Kolkata",
      dpdpConsent: true,
    });
    expect(res.success).toBe(true);
  });

  it("rejects medicine end date earlier than start date", () => {
    const res = medicineSchema.safeParse({
      name: "Vitamin D3",
      prescribed_dosage: "1 tablet daily",
      medicine_type: "tablet",
      start_date: "2026-12-10",
      end_date: "2026-12-01",
      stock_quantity: 30,
      low_stock_threshold: 5,
      stock_unit: "tablets",
      ocr_verified: false,
      status: "active",
    });
    expect(res.success).toBe(false);
  });

  it("accepts empty string dependent_id and normalizes to null", () => {
    const res = medicineSchema.safeParse({
      name: "Vitamin D3",
      prescribed_dosage: "1 tablet daily",
      medicine_type: "tablet",
      start_date: "2026-12-10",
      end_date: "",
      dependent_id: "",
      stock_quantity: 30,
      low_stock_threshold: 5,
      stock_unit: "tablets",
      ocr_verified: false,
      status: "active",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.dependent_id).toBeNull();
      expect(res.data.end_date).toBeNull();
    }
  });

  it("requires explicit consent for family sharing invitations", () => {
    const res = familyInviteSchema.safeParse({
      invited_email: "family@example.com",
      member_name: "Priya",
      relationship: "Spouse",
      member_role: "family_member",
      consent_given: false,
      waiting_period_minutes: 30,
      follow_up_minutes: 15,
    });
    expect(res.success).toBe(false);
  });

  it("requires parental consent for guardian-managed child profiles", () => {
    const res = dependentSchema.safeParse({
      full_name: "Rohan Sharma",
      date_of_birth: "2018-05-10",
      relationship: "child",
      parental_consent: false,
    });
    expect(res.success).toBe(false);
  });

  it("validates reminder schedule times and days", () => {
    const res = scheduleSchema.safeParse({
      medicine_id: "11111111-1111-4111-8111-111111111111",
      label: "Morning medicine",
      reminder_time: "08:00",
      repeat_mode: "selected_days",
      days_of_week: [1, 3, 5],
      dosage_units_per_intake: 1,
      start_date: "2026-12-08",
      timezone: "Asia/Kolkata",
      is_active: true,
    });
    expect(res.success).toBe(true);
  });
});
