import type { ReminderScheduleRow } from "@/types/database";

/**
 * Returns YYYY-MM-DD and day-of-week (0=Sun..6=Sat) in the target timezone.
 */
export function getLocalDateParts(date: Date, timeZone: string): {
  dateStr: string;
  dayOfWeek: number;
  timeStr: string;
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    weekday: "short",
  });

  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = get("hour") === "24" ? "00" : get("hour");
  const minute = get("minute");
  const second = get("second");

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return {
    dateStr: `${year}-${month}-${day}`,
    dayOfWeek: weekdayMap[get("weekday")] ?? date.getUTCDay(),
    timeStr: `${hour}:${minute}:${second}`,
  };
}

/**
 * Converts a local date ("YYYY-MM-DD") and time ("HH:MM" or "HH:MM:SS")
 * in a specific IANA timezone to a UTC Date.
 */
export function zonedDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string
): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm, ss = 0] = timeStr.split(":").map(Number);

  // Initial UTC guess
  const utcGuess = new Date(Date.UTC(y, m - 1, d, hh, mm, ss));

  // Measure offset between guess in target TZ and UTC
  const localParts = getLocalDateParts(utcGuess, timeZone);
  const [ly, lm, ld] = localParts.dateStr.split("-").map(Number);
  const [lhh, lmm, lss] = localParts.timeStr.split(":").map(Number);

  const localAsUtc = Date.UTC(ly, lm - 1, ld, lhh, lmm, lss);
  const offsetMs = localAsUtc - utcGuess.getTime();

  return new Date(Date.UTC(y, m - 1, d, hh, mm, ss) - offsetMs);
}

/**
 * Checks whether a schedule is active on a given local YYYY-MM-DD and weekday.
 */
export function isScheduleDueOnDate(
  schedule: Pick<
    ReminderScheduleRow,
    "is_active" | "start_date" | "end_date" | "repeat_mode" | "days_of_week"
  >,
  dateStr: string,
  dayOfWeek: number
): boolean {
  if (!schedule.is_active) return false;
  if (dateStr < schedule.start_date) return false;
  if (schedule.end_date && dateStr > schedule.end_date) return false;
  if (schedule.repeat_mode === "daily") return true;
  return schedule.days_of_week.includes(dayOfWeek);
}

/**
 * Generates UTC scheduled timestamps for a schedule over a date range [fromDate, days].
 */
export function generateOccurrencesForSchedule(
  schedule: ReminderScheduleRow,
  fromDate: Date,
  days = 7
): Array<{ scheduledForUtc: string; localDate: string }> {
  const tz = schedule.timezone || "Asia/Kolkata";
  const results: Array<{ scheduledForUtc: string; localDate: string }> = [];

  for (let offset = 0; offset < days; offset++) {
    const probe = new Date(fromDate.getTime() + offset * 24 * 60 * 60 * 1000);
    const { dateStr, dayOfWeek } = getLocalDateParts(probe, tz);

    if (isScheduleDueOnDate(schedule, dateStr, dayOfWeek)) {
      const utcDate = zonedDateTimeToUtc(dateStr, schedule.reminder_time, tz);
      results.push({
        scheduledForUtc: utcDate.toISOString(),
        localDate: dateStr,
      });
    }
  }

  return results;
}
