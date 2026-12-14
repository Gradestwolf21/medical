export const MEDICAL_SAFETY_DISCLAIMER =
  "MediCare is a medication reminder and tracking tool only. It does not provide medical advice, diagnose conditions, prescribe medicines, or recommend dosage changes. Never take an extra dose after an unconfirmed or missed reminder without consulting your doctor or pharmacist.";

export const NOTIFICATION_FAILURE_DISCLAIMER =
  "An unconfirmed dose or a notification delivery failure is treated as unknown status and is not proof that a medicine was not taken.";

export const REMINDER_PROMPT_TITLE = "Time to take your medicine! Please confirm whether you have taken it.";

export const FAMILY_ALERT_TEMPLATE =
  "Reminder: A scheduled medicine dose for your connected family member has not yet been confirmed. Please check with them.";

export const DPDP_PRIVACY_SUMMARY =
  "Under India's Digital Personal Data Protection (DPDP) framework, your health and reminder records are stored strictly with your explicit consent. You control what family members can see, can download your data anytime, and can permanently delete your account and associated files.";

export const REMINDER_ACTIONS = {
  TAKEN: "I Have Taken It",
  SNOOZE: "Remind Me Later",
} as const;
