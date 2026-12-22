import { z } from "zod";

export const userRoleSchema = z.enum(["individual", "family_member", "caregiver"]);

export const medicineTypeSchema = z.enum([
  "tablet",
  "capsule",
  "syrup",
  "injection",
  "drops",
  "inhaler",
  "cream",
  "other",
]);

export const medicineStatusSchema = z.enum(["active", "completed", "paused"]);

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
    email: z.string().trim().email("Please enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must include an uppercase letter")
      .regex(/[0-9]/, "Password must include a number"),
    confirmPassword: z.string(),
    role: userRoleSchema,
    timezone: z.string().trim().min(2).default("Asia/Kolkata"),
    dpdpConsent: z.boolean().refine((v) => v === true, {
      message: "Explicit consent is required under the DPDP privacy framework to process health reminders.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must include an uppercase letter")
      .regex(/[0-9]/, "Password must include a number"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(100),
  phone: z.string().trim().max(24).nullable().optional(),
  timezone: z.string().trim().min(2).max(64),
  language: z.enum(["en", "hi", "ta"]),
  theme: z.enum(["light", "dark", "system"]),
  doctor_name: z.string().trim().max(100).nullable().optional(),
  doctor_phone: z.string().trim().max(24).nullable().optional(),
  emergency_contact_name: z.string().trim().max(100).nullable().optional(),
  emergency_contact_phone: z.string().trim().max(24).nullable().optional(),
  data_retention_days: z.coerce.number().int().min(30).max(3650).default(365),
});

export const medicineSchema = z
  .object({
    name: z.string().trim().min(1, "Medicine name is required").max(150),
    prescribed_dosage: z.string().trim().min(1, "Prescribed dosage is required").max(120),
    medicine_type: medicineTypeSchema,
    doctor_instructions: z.string().trim().max(1000).nullable().optional(),
    prescribed_by: z.string().trim().max(120).nullable().optional(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid start date required"),
    end_date: z
      .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(""), z.null()])
      .optional()
      .transform((val) => (val === "" ? null : val ?? null)),
    stock_quantity: z.coerce.number().min(0, "Stock cannot be negative").max(100000),
    low_stock_threshold: z.coerce.number().min(0).max(10000).default(5),
    stock_unit: z.string().trim().min(1).max(30).default("units"),
    dependent_id: z
      .union([z.string().uuid(), z.literal(""), z.null()])
      .optional()
      .transform((val) => (val === "" ? null : val ?? null)),
    image_url: z.string().max(500).nullable().optional(),
    ocr_extracted_text: z.string().max(4000).nullable().optional(),
    ocr_verified: z.boolean().default(false),
    status: medicineStatusSchema.default("active"),
  })
  .refine(
    (data) => !data.end_date || data.end_date >= data.start_date,
    {
      message: "End date cannot be earlier than start date",
      path: ["end_date"],
    }
  );

export const scheduleSchema = z
  .object({
    medicine_id: z.string().uuid("Valid medicine ID is required"),
    label: z.string().trim().min(1, "Label is required").max(80),
    reminder_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Valid HH:MM time required"),
    repeat_mode: z.enum(["daily", "selected_days"]),
    days_of_week: z.array(z.number().int().min(0).max(6)).min(1, "Select at least one day"),
    dosage_units_per_intake: z.coerce.number().positive("Must be greater than 0").max(100).default(1),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    end_date: z
      .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(""), z.null()])
      .optional()
      .transform((val) => (val === "" ? null : val ?? null)),
    timezone: z.string().trim().min(2).default("Asia/Kolkata"),
    is_active: z.boolean().default(true),
  })
  .refine(
    (data) => !data.end_date || data.end_date >= data.start_date,
    {
      message: "Schedule end date cannot be earlier than start date",
      path: ["end_date"],
    }
  );

export const doseConfirmSchema = z.object({
  action: z.enum(["taken", "snoozed", "skipped"]),
  snooze_minutes: z.coerce.number().int().min(5).max(120).optional().default(15),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const familyInviteSchema = z.object({
  invited_email: z.string().trim().email("Valid email address required"),
  member_name: z.string().trim().min(1, "Name is required").max(100),
  relationship: z.string().trim().min(1, "Relationship is required").max(60),
  member_role: z.enum(["family_member", "caregiver"]),
  consent_given: z.boolean().refine((v) => v === true, {
    message: "You must give explicit consent before sharing reminder status with a family member or caregiver.",
  }),
  receive_alerts: z.boolean().default(true),
  share_medicine_names: z.boolean().default(false),
  waiting_period_minutes: z.coerce.number().int().min(15).max(240).default(30),
  follow_up_minutes: z.coerce.number().int().min(5).max(60).default(15),
});

export const familyUpdateSchema = z.object({
  connection_id: z.string().uuid(),
  status: z.enum(["pending", "accepted", "revoked"]).optional(),
  consent_given: z.boolean().optional(),
  receive_alerts: z.boolean().optional(),
  share_medicine_names: z.boolean().optional(),
  waiting_period_minutes: z.coerce.number().int().min(15).max(240).optional(),
  follow_up_minutes: z.coerce.number().int().min(5).max(60).optional(),
});

export const dependentSchema = z.object({
  full_name: z.string().trim().min(2, "Dependent name is required").max(100),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date of birth required"),
  relationship: z.enum(["child", "ward"]),
  parental_consent: z.boolean().refine((v) => v === true, {
    message: "Guardian/parental consent is required to manage a minor or ward profile.",
  }),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const notificationPrefsSchema = z.object({
  push_enabled: z.boolean(),
  in_app_enabled: z.boolean(),
  email_enabled: z.boolean(),
  sms_enabled: z.boolean(),
  whatsapp_enabled: z.boolean(),
  sms_phone: z.string().trim().max(24).nullable().optional(),
  whatsapp_phone: z.string().trim().max(24).nullable().optional(),
  family_notifications_enabled: z.boolean(),
  low_stock_alerts_enabled: z.boolean(),
  upcoming_reminder_minutes: z.coerce.number().int().min(0).max(60).default(0),
  quiet_hours_start: z.string().nullable().optional(),
  quiet_hours_end: z.string().nullable().optional(),
});
