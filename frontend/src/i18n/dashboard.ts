import type { Locale } from './locale'

export const dashboardMessages = {
  en: {
    allModules: 'All Modules',
    quickAccess: 'Quick Access',
    language: 'Language',
    theme: 'Theme',
    light: 'Light',
    dark: 'Dark',
    signedInAs: 'Signed in as',
    myProfile: 'My Profile & Password',
    systemSettings: 'System Settings',
    logout: 'Logout',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    modulesTitleAdmin: 'All Administrative Modules',
    modulesTitleTeacher: 'All Teaching Modules',
    modulesTitleStudent: 'All Student Modules',
    modulesSubtitle: "St. Anthony's College Daily Operations Workspace",
    closeModules: 'Close all modules',
    publicSite: 'Public Site',
  },
  am: {
    allModules: 'ሁሉም ክፍሎች',
    quickAccess: 'ፈጣን መዳረሻ',
    language: 'ቋንቋ',
    theme: 'ገጽታ',
    light: 'ብርሃን',
    dark: 'ጨለማ',
    signedInAs: 'እንደዚህ ገብተዋል',
    myProfile: 'የእኔ መገለጫ እና የይለፍ ቃል',
    systemSettings: 'የሥርዓት ቅንብሮች',
    logout: 'ውጣ',
    openMenu: 'የአሰሳ ምናሌን ክፈት',
    closeMenu: 'የአሰሳ ምናሌን ዝጋ',
    modulesTitleAdmin: 'ሁሉም አስተዳደራዊ ክፍሎች',
    modulesTitleTeacher: 'ሁሉም የትምህርት ክፍሎች',
    modulesTitleStudent: 'ሁሉም የተማሪ ክፍሎች',
    modulesSubtitle: 'የቅዱስ አንቶኒ ኮሌጅ ዕለታዊ እንቅስቃሴ ስራ ቦታ',
    closeModules: 'ሁሉንም ክፍሎች ዝጋ',
    publicSite: 'የሕዝብ ገጽ',
  },
} as const

export const dashboardNavLabels: Record<Locale, Record<string, string>> = {
  en: {},
  am: {
    Overview: 'አጠቃላይ እይታ', Students: 'ተማሪዎች', Staff: 'ሰራተኞች', Academics: 'አካዴሚክ', Communication: 'ግንኙነት', Reports: 'ሪፖርቶች', Settings: 'ቅንብሮች',
    'Academic Structure': 'የአካዴሚክ መዋቅር', 'Academic Calendar': 'የአካዴሚክ ቀን መቁጠሪያ', Enrollment: 'ምዝገባ', Timetable: 'ጊዜ ሰንጠረዥ', Attendance: 'መገኘት', 'Assessments & Grades': 'ግምገማዎች እና ውጤቶች',
    Announcements: 'ማስታወቂያዎች', 'Resources & Documents': 'ሀብቶች እና ሰነዶች',
    'My Classes': 'የእኔ ክፍሎች', 'Schedule & Attendance': 'መርሐ ግብር እና መገኘት', 'Teaching Resources': 'የትምህርት ሀብቶች', 'My Profile': 'የእኔ መገለጫ',
    'My Courses': 'የእኔ ትምህርቶች', 'Grade Report': 'የውጤት ሪፖርት', Schedule: 'መርሐ ግብር', Resources: 'ሀብቶች', Progress: 'እድገት', Transcript: 'የትምህርት ማስረጃ', Profile: 'መገለጫ', 'Documents & Services': 'ሰነዶች እና አገልግሎቶች',
  },
}

export function translateDashboardLabel(locale: Locale, label: string): string {
  return dashboardNavLabels[locale][label] ?? label
}
