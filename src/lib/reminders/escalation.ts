import type { DoseLogRow } from "@/types/database";

export type EscalationAction =
  | "send_initial_reminder"
  | "send_snoozed_reminder"
  | "send_follow_up"
  | "escalate_to_family"
  | "mark_unconfirmed"
  | "none";

export interface EscalationConfig {
  followUpMinutes: number; // default 15
  familyWaitingMinutes: number; // default 30
  unconfirmedCutoffMinutes: number; // default 120
  familyNotificationsEnabled: boolean;
}

/**
 * Pure state-machine evaluation for a single dose log at `now`.
 * Safety rules:
 * - Never auto-marks a dose as `taken`
 * - Never marks a dose as `missed` automatically; uses `unconfirmed` (unknown)
 * - Prevents duplicate stages using `status`, `follow_up_sent_at`, `family_escalated_at`
 */
export function evaluateDoseEscalation(
  dose: Pick<
    DoseLogRow,
    | "status"
    | "scheduled_for"
    | "snoozed_until"
    | "confirmed_at"
    | "follow_up_sent_at"
    | "family_escalated_at"
  >,
  now: Date,
  config: EscalationConfig
): EscalationAction {
  if (
    dose.status === "taken" ||
    dose.status === "skipped" ||
    dose.status === "unconfirmed" ||
    dose.confirmed_at
  ) {
    return "none";
  }

  const nowMs = now.getTime();
  const scheduledMs = new Date(dose.scheduled_for).getTime();

  // Not yet due
  if (nowMs < scheduledMs) {
    return "none";
  }

  // Handle snoozed reminder
  if (dose.status === "snoozed") {
    if (dose.snoozed_until && nowMs >= new Date(dose.snoozed_until).getTime()) {
      return "send_snoozed_reminder";
    }
    return "none";
  }

  // 1. Initial reminder at scheduled time
  if (dose.status === "pending") {
    return "send_initial_reminder";
  }

  // Dose has been reminded; check elapsed minutes since scheduled time
  const elapsedMinutes = (nowMs - scheduledMs) / 60_000;

  // 2. Follow-up reminder after configured delay (default 15 minutes)
  if (!dose.follow_up_sent_at && elapsedMinutes >= config.followUpMinutes) {
    return "send_follow_up";
  }

  // 3. Family escalation after configurable waiting period (only if enabled and not already sent)
  if (
    config.familyNotificationsEnabled &&
    dose.follow_up_sent_at &&
    !dose.family_escalated_at &&
    elapsedMinutes >= config.familyWaitingMinutes
  ) {
    return "escalate_to_family";
  }

  // 4. After cutoff window, transition to `unconfirmed` (treated as unknown, not automatically missed)
  if (elapsedMinutes >= config.unconfirmedCutoffMinutes) {
    return "mark_unconfirmed";
  }

  return "none";
}
