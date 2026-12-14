export type UserRole = "individual" | "family_member" | "caregiver";

export type MedicineType =
  | "tablet"
  | "capsule"
  | "syrup"
  | "injection"
  | "drops"
  | "inhaler"
  | "cream"
  | "other";

export type MedicineStatus = "active" | "completed" | "paused";

export type RepeatMode = "daily" | "selected_days";

export type DoseStatus =
  | "pending"
  | "reminded"
  | "snoozed"
  | "taken"
  | "skipped"
  | "unconfirmed";

export type ConnectionStatus = "pending" | "accepted" | "revoked";

export type NotificationType =
  | "dose_reminder"
  | "follow_up"
  | "family_escalation"
  | "low_stock"
  | "upcoming";

export type NotificationChannel = "push" | "in_app" | "email" | "sms" | "whatsapp";

export type NotificationStatus = "queued" | "sent" | "failed" | "read";

export type ConsentType =
  | "dpdp_processing"
  | "family_sharing"
  | "parental_guardian"
  | "notifications";

export type SupportedLanguage = "en" | "hi" | "ta";
export type ThemePreference = "light" | "dark" | "system";

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone: string | null;
  avatar_url: string | null;
  timezone: string;
  language: SupportedLanguage;
  theme: ThemePreference;
  doctor_name: string | null;
  doctor_phone: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  dpdp_consent_at: string | null;
  data_retention_days: number;
  created_at: string;
  updated_at: string;
}

export interface DependentRow {
  id: string;
  guardian_id: string;
  full_name: string;
  date_of_birth: string;
  relationship: "child" | "ward";
  parental_consent_at: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MedicineRow {
  id: string;
  owner_id: string;
  dependent_id: string | null;
  name: string;
  prescribed_dosage: string;
  medicine_type: MedicineType;
  doctor_instructions: string | null;
  prescribed_by: string | null;
  start_date: string;
  end_date: string | null;
  stock_quantity: number;
  low_stock_threshold: number;
  stock_unit: string;
  image_url: string | null;
  ocr_extracted_text: string | null;
  ocr_verified: boolean;
  status: MedicineStatus;
  created_at: string;
  updated_at: string;
}

export interface ReminderScheduleRow {
  id: string;
  medicine_id: string;
  owner_id: string;
  label: string;
  reminder_time: string;
  repeat_mode: RepeatMode;
  days_of_week: number[];
  dosage_units_per_intake: number;
  start_date: string;
  end_date: string | null;
  timezone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DoseLogRow {
  id: string;
  schedule_id: string;
  medicine_id: string;
  owner_id: string;
  dependent_id: string | null;
  scheduled_for: string;
  status: DoseStatus;
  snoozed_until: string | null;
  confirmed_at: string | null;
  follow_up_sent_at: string | null;
  family_escalated_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FamilyConnectionRow {
  id: string;
  patient_id: string;
  member_id: string | null;
  invited_email: string;
  member_name: string | null;
  relationship: string;
  member_role: "family_member" | "caregiver";
  status: ConnectionStatus;
  consent_given: boolean;
  consent_given_at: string | null;
  receive_alerts: boolean;
  share_medicine_names: boolean;
  waiting_period_minutes: number;
  follow_up_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreferencesRow {
  user_id: string;
  push_enabled: boolean;
  in_app_enabled: boolean;
  email_enabled: boolean;
  sms_enabled: boolean;
  whatsapp_enabled: boolean;
  sms_phone: string | null;
  whatsapp_phone: string | null;
  family_notifications_enabled: boolean;
  low_stock_alerts_enabled: boolean;
  upcoming_reminder_minutes: number;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  updated_at: string;
}

export interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
}

export interface NotificationLogRow {
  id: string;
  recipient_id: string;
  dose_log_id: string | null;
  medicine_id: string | null;
  notification_type: NotificationType;
  channel: NotificationChannel;
  title: string;
  body: string;
  status: NotificationStatus;
  attempt_count: number;
  fallback_used: string | null;
  error_message: string | null;
  dedupe_key: string | null;
  created_at: string;
  delivered_at: string | null;
}

export interface ConsentRecordRow {
  id: string;
  user_id: string;
  consent_type: ConsentType;
  granted: boolean;
  purpose: string;
  created_at: string;
}
