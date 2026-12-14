import type { SupportedLanguage } from "@/types/database";

export type TranslationKeys = {
  appName: string;
  tagline: string;
  navDashboard: string;
  navMedicines: string;
  navAddMedicine: string;
  navCalendar: string;
  navFamily: string;
  navFamilyMembers: string;
  navHistory: string;
  navReports: string;
  navNotifications: string;
  navProfile: string;
  signOut: string;
  reminderPrompt: string;
  iHaveTakenIt: string;
  remindMeLater: string;
  skipDose: string;
  activeMedicines: string;
  todaysDoses: string;
  medicinesTaken: string;
  pendingConfirmations: string;
  unconfirmedDoses: string;
  weeklyAdherence: string;
  upcomingReminders: string;
  stockStatus: string;
  safetyBannerTitle: string;
};

export const DICTIONARIES: Record<SupportedLanguage, TranslationKeys> = {
  en: {
    appName: "MediCare",
    tagline: "Smart Medicine Reminder & Family Notification Platform",
    navDashboard: "Dashboard",
    navMedicines: "Medicines",
    navAddMedicine: "Add Medicine",
    navCalendar: "Calendar",
    navFamily: "Family Dashboard",
    navFamilyMembers: "Family Members",
    navHistory: "History",
    navReports: "Reports & Analytics",
    navNotifications: "Notifications",
    navProfile: "Profile & Privacy",
    signOut: "Sign Out",
    reminderPrompt: "Time to take your medicine! Please confirm whether you have taken it.",
    iHaveTakenIt: "I Have Taken It",
    remindMeLater: "Remind Me Later",
    skipDose: "Skip",
    activeMedicines: "Active Medicines",
    todaysDoses: "Today's Scheduled Doses",
    medicinesTaken: "Medicines Taken",
    pendingConfirmations: "Pending Confirmations",
    unconfirmedDoses: "Unconfirmed (Unknown)",
    weeklyAdherence: "Weekly Adherence",
    upcomingReminders: "Upcoming Reminders",
    stockStatus: "Medicine Stock Status",
    safetyBannerTitle: "Medical Safety & Tracking Notice",
  },
  hi: {
    appName: "मेडीकेयर (MediCare)",
    tagline: "स्मार्ट दवा रिमाइंडर और पारिवारिक सूचना मंच",
    navDashboard: "डैशबोर्ड",
    navMedicines: "दवाइयाँ",
    navAddMedicine: "दवा जोड़ें",
    navCalendar: "कैलेंडर",
    navFamily: "परिवार डैशबोर्ड",
    navFamilyMembers: "परिवार के सदस्य",
    navHistory: "इतिहास",
    navReports: "रिपोर्ट और विश्लेषण",
    navNotifications: "सूचना सेटिंग्स",
    navProfile: "प्रोफ़ाइल और गोपनीयता",
    signOut: "लॉग आउट",
    reminderPrompt: "आपकी दवा लेने का समय हो गया है! कृपया पुष्टि करें कि क्या आपने इसे ले लिया है।",
    iHaveTakenIt: "मैंने ले ली है",
    remindMeLater: "बाद में याद दिलाएं",
    skipDose: "छोड़ें",
    activeMedicines: "सक्रिय दवाइयाँ",
    todaysDoses: "आज की निर्धारित खुराक",
    medicinesTaken: "ली गई दवाइयाँ",
    pendingConfirmations: "लंबित पुष्टि",
    unconfirmedDoses: "अपुष्ट (अज्ञात)",
    weeklyAdherence: "साप्ताहिक पालन",
    upcomingReminders: "आगामी रिमाइंडर",
    stockStatus: "दवा स्टॉक स्थिति",
    safetyBannerTitle: "चिकित्सा सुरक्षा सूचना",
  },
  ta: {
    appName: "மெடிகேர் (MediCare)",
    tagline: "புத்திசாலி மருந்து நினைவூட்டல் மற்றும் குடும்ப அறிவிப்பு தளம்",
    navDashboard: "முகப்பு",
    navMedicines: "மருந்துகள்",
    navAddMedicine: "மருந்து சேர்க்க",
    navCalendar: "நாட்காட்டி",
    navFamily: "குடும்ப முகப்பு",
    navFamilyMembers: "குடும்ப உறுப்பினர்கள்",
    navHistory: "வரலாறு",
    navReports: "அறிக்கைகள்",
    navNotifications: "அறிவிப்புகள்",
    navProfile: "சுயவிவரம் & தனியுரிமை",
    signOut: "வெளியேறு",
    reminderPrompt: "உங்கள் மருந்தை எடுத்துக்கொள்ளும் நேரம்! நீங்கள் எடுத்துக்கொண்டீர்களா என்பதை உறுதிப்படுத்தவும்.",
    iHaveTakenIt: "நான் எடுத்துக்கொண்டேன்",
    remindMeLater: "பின்னர் நினைவூட்டு",
    skipDose: "தவிர்க்கவும்",
    activeMedicines: "செயலில் உள்ள மருந்துகள்",
    todaysDoses: "இன்றைய அளவுகள்",
    medicinesTaken: "எடுத்த மருந்துகள்",
    pendingConfirmations: "நிலுவை உறுதிப்படுத்தல்",
    unconfirmedDoses: "உறுதிப்படுத்தப்படாதவை",
    weeklyAdherence: "வாராந்திர ஒழுங்கு",
    upcomingReminders: "வரவிருக்கும் நினைவூட்டல்கள்",
    stockStatus: "மருந்து இருப்பு நிலை",
    safetyBannerTitle: "மருத்துவ பாதுகாப்பு அறிவிப்பு",
  },
};

export function getDictionary(lang: SupportedLanguage = "en"): TranslationKeys {
  return DICTIONARIES[lang] ?? DICTIONARIES.en;
}
