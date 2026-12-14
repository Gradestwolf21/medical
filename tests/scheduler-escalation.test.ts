import { describe, expect, it } from "vitest";
import { evaluateDoseEscalation } from "@/lib/reminders/escalation";
import {
  generateOccurrencesForSchedule,
  zonedDateTimeToUtc,
} from "@/lib/reminders/scheduler";
import type { ReminderScheduleRow } from "@/types/database";

describe("Timezone Scheduler & Family Escalation State Machine", () => {
  it("converts Asia/Kolkata 08:00 local time to 02:30 UTC accurately", () => {
    const utc = zonedDateTimeToUtc("2026-12-08", "08:00:00", "Asia/Kolkata");
    expect(utc.toISOString()).toBe("2026-12-08T02:30:00.000Z");
  });

  it("generates occurrences only on selected days of the week", () => {
    const schedule: ReminderScheduleRow = {
      id: "sched-1",
      medicine_id: "med-1",
      owner_id: "user-1",
      label: "Morning",
      reminder_time: "08:00:00",
      repeat_mode: "selected_days",
      days_of_week: [2], // Tuesday (2026-12-08 is Tuesday)
      dosage_units_per_intake: 1,
      start_date: "2026-12-01",
      end_date: "2026-12-31",
      timezone: "Asia/Kolkata",
      is_active: true,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    };

    const occs = generateOccurrencesForSchedule(
      schedule,
      new Date("2026-12-08T00:00:00Z"),
      7
    );
    expect(occs).toHaveLength(1);
    expect(occs[0]?.localDate).toBe("2026-12-08");
  });

  it("follows initial -> 15m follow-up -> 30m family escalation -> unconfirmed safely", () => {
    const scheduled = "2026-12-08T02:30:00.000Z"; // 8:00 AM IST
    const config = {
      followUpMinutes: 15,
      familyWaitingMinutes: 30,
      unconfirmedCutoffMinutes: 120,
      familyNotificationsEnabled: true,
    };

    // Before 8:00 AM -> none
    expect(
      evaluateDoseEscalation(
        {
          status: "pending",
          scheduled_for: scheduled,
          snoozed_until: null,
          confirmed_at: null,
          follow_up_sent_at: null,
          family_escalated_at: null,
        },
        new Date("2026-12-08T02:29:00.000Z"),
        config
      )
    ).toBe("none");

    // At 8:00 AM -> initial reminder
    expect(
      evaluateDoseEscalation(
        {
          status: "pending",
          scheduled_for: scheduled,
          snoozed_until: null,
          confirmed_at: null,
          follow_up_sent_at: null,
          family_escalated_at: null,
        },
        new Date("2026-12-08T02:30:00.000Z"),
        config
      )
    ).toBe("send_initial_reminder");

    // At 8:15 AM (after initial reminder) -> 15m follow-up
    expect(
      evaluateDoseEscalation(
        {
          status: "reminded",
          scheduled_for: scheduled,
          snoozed_until: null,
          confirmed_at: null,
          follow_up_sent_at: null,
          family_escalated_at: null,
        },
        new Date("2026-12-08T02:45:00.000Z"),
        config
      )
    ).toBe("send_follow_up");

    // At 8:30 AM (after follow-up sent) -> escalate to family
    expect(
      evaluateDoseEscalation(
        {
          status: "reminded",
          scheduled_for: scheduled,
          snoozed_until: null,
          confirmed_at: null,
          follow_up_sent_at: "2026-12-08T02:45:00.000Z",
          family_escalated_at: null,
        },
        new Date("2026-12-08T03:00:00.000Z"),
        config
      )
    ).toBe("escalate_to_family");

    // Repeated evaluation after escalation -> does NOT duplicate family alert
    expect(
      evaluateDoseEscalation(
        {
          status: "reminded",
          scheduled_for: scheduled,
          snoozed_until: null,
          confirmed_at: null,
          follow_up_sent_at: "2026-12-08T02:45:00.000Z",
          family_escalated_at: "2026-12-08T03:00:00.000Z",
        },
        new Date("2026-12-08T03:15:00.000Z"),
        config
      )
    ).toBe("none");

    // After 120 minutes -> mark_unconfirmed (unknown), never auto-taken
    expect(
      evaluateDoseEscalation(
        {
          status: "reminded",
          scheduled_for: scheduled,
          snoozed_until: null,
          confirmed_at: null,
          follow_up_sent_at: "2026-12-08T02:45:00.000Z",
          family_escalated_at: "2026-12-08T03:00:00.000Z",
        },
        new Date("2026-12-08T04:31:00.000Z"),
        config
      )
    ).toBe("mark_unconfirmed");
  });

  it("never escalates once user confirmed taken", () => {
    expect(
      evaluateDoseEscalation(
        {
          status: "taken",
          scheduled_for: "2026-12-08T02:30:00.000Z",
          snoozed_until: null,
          confirmed_at: "2026-12-08T02:32:00.000Z",
          follow_up_sent_at: null,
          family_escalated_at: null,
        },
        new Date("2026-12-08T03:30:00.000Z"),
        {
          followUpMinutes: 15,
          familyWaitingMinutes: 30,
          unconfirmedCutoffMinutes: 120,
          familyNotificationsEnabled: true,
        }
      )
    ).toBe("none");
  });
});
