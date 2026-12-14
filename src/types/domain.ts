import type {
  DoseLogRow,
  FamilyConnectionRow,
  MedicineRow,
  ProfileRow,
  ReminderScheduleRow,
} from "./database";

export interface MedicineWithSchedules extends MedicineRow {
  reminder_schedules?: ReminderScheduleRow[];
}

export interface DoseLogWithMedicine extends DoseLogRow {
  medicines?: Pick<
    MedicineRow,
    "id" | "name" | "prescribed_dosage" | "medicine_type" | "stock_quantity" | "stock_unit" | "low_stock_threshold"
  > | null;
  reminder_schedules?: Pick<ReminderScheduleRow, "id" | "label" | "reminder_time" | "dosage_units_per_intake"> | null;
}

export interface FamilyMemberDashboardItem {
  connection: FamilyConnectionRow;
  patient: Pick<ProfileRow, "id" | "full_name" | "email" | "timezone" | "avatar_url">;
  upcomingDoses: Array<{
    id: string;
    scheduled_for: string;
    status: DoseLogRow["status"];
    confirmed_at: string | null;
    label: string;
    medicine_name: string | null;
  }>;
  stats: {
    totalDosesLast7Days: number;
    takenLast7Days: number;
    unconfirmedLast7Days: number;
    skippedLast7Days: number;
    adherencePercent: number;
  };
}

export interface DailyAdherencePoint {
  date: string;
  label: string;
  taken: number;
  unconfirmed: number;
  skipped: number;
  pending: number;
  adherencePercent: number;
}

export interface AdherenceSummary {
  totalDoses: number;
  takenCount: number;
  pendingCount: number;
  unconfirmedCount: number;
  skippedCount: number;
  adherencePercent: number;
  dailySeries: DailyAdherencePoint[];
}

export interface OcrSuggestion {
  rawText: string;
  suggestedName: string | null;
  suggestedStrength: string | null;
  confidenceNote: string;
}
