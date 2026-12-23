/**
 * Centralized Placeholder Data Adapter
 * ------------------------------------
 * Contains clearly labeled sample/placeholder datasets ONLY for institutional
 * views and metrics that do not yet have a backing database table or API endpoint.
 * All UI consumers must surface a visible "Placeholder Data" badge/notice and
 * must NEVER allow placeholder write actions to pretend records were saved.
 */

export interface PlaceholderTrendPoint {
  period: string
  enrollment: number
  passRate: number
  attendanceRate: number
}

export const PLACEHOLDER_ENROLLMENT_TRENDS: PlaceholderTrendPoint[] = [
  { period: '2022/23 S1', enrollment: 410, passRate: 84, attendanceRate: 88 },
  { period: '2022/23 S2', enrollment: 438, passRate: 86, attendanceRate: 89 },
  { period: '2023/24 S1', enrollment: 472, passRate: 85, attendanceRate: 90 },
  { period: '2023/24 S2', enrollment: 496, passRate: 87, attendanceRate: 91 },
  { period: '2024/25 S1', enrollment: 530, passRate: 88, attendanceRate: 92 },
]

export interface PlaceholderPrerequisiteRule {
  courseCode: string
  courseTitle: string
  prerequisiteCodes: string[]
  minGrade: string
}

export const PLACEHOLDER_PREREQUISITES: PlaceholderPrerequisiteRule[] = [
  {
    courseCode: 'CS-202',
    courseTitle: 'Data Structures & Algorithms',
    prerequisiteCodes: ['CS-101'],
    minGrade: 'C',
  },
  {
    courseCode: 'CS-301',
    courseTitle: 'Database Management Systems',
    prerequisiteCodes: ['CS-202'],
    minGrade: 'C',
  },
  {
    courseCode: 'NUR-204',
    courseTitle: 'Clinical Nursing Practicum II',
    prerequisiteCodes: ['NUR-102', 'BIO-105'],
    minGrade: 'B-',
  },
  {
    courseCode: 'ACC-210',
    courseTitle: 'Intermediate Financial Accounting',
    prerequisiteCodes: ['ACC-101'],
    minGrade: 'C+',
  },
]

export interface PlaceholderRetentionCohort {
  cohort: string
  intakeCount: number
  retainedPct: number
  graduatedPct: number
  dropoutPct: number
}

export const PLACEHOLDER_RETENTION_COHORTS: PlaceholderRetentionCohort[] = [
  { cohort: '2021/22 Intake', intakeCount: 165, retainedPct: 12, graduatedPct: 78, dropoutPct: 10 },
  { cohort: '2022/23 Intake', intakeCount: 184, retainedPct: 84, graduatedPct: 6, dropoutPct: 10 },
  { cohort: '2023/24 Intake', intakeCount: 205, retainedPct: 91, graduatedPct: 0, dropoutPct: 9 },
  { cohort: '2024/25 Intake', intakeCount: 220, retainedPct: 95, graduatedPct: 0, dropoutPct: 5 },
]

export interface PlaceholderAnnouncementReadMetric {
  announcementId: number
  targetCount: number
  readCount: number
}

export const PLACEHOLDER_ANNOUNCEMENT_READ_METRICS: PlaceholderAnnouncementReadMetric[] = [
  { announcementId: 1, targetCount: 420, readCount: 312 },
  { announcementId: 2, targetCount: 85, readCount: 71 },
  { announcementId: 3, targetCount: 530, readCount: 408 },
]

export interface PlaceholderProgressionEligibility {
  studentNumber: string
  studentName: string
  program: string
  creditsEarned: number
  creditsRequired: number
  gpa: number
  status: 'Eligible for Graduation' | 'Eligible for Promotion' | 'Academic Probation'
}

export const PLACEHOLDER_PROGRESSION_ELIGIBILITY: PlaceholderProgressionEligibility[] = [
  {
    studentNumber: 'ST-2022-001',
    studentName: 'Sample Student A',
    program: 'BSc Computer Science',
    creditsEarned: 120,
    creditsRequired: 120,
    gpa: 3.65,
    status: 'Eligible for Graduation',
  },
  {
    studentNumber: 'ST-2023-014',
    studentName: 'Sample Student B',
    program: 'Diploma in Nursing',
    creditsEarned: 62,
    creditsRequired: 60,
    gpa: 3.22,
    status: 'Eligible for Promotion',
  },
  {
    studentNumber: 'ST-2024-039',
    studentName: 'Sample Student C',
    program: 'BA Business Administration',
    creditsEarned: 21,
    creditsRequired: 30,
    gpa: 1.85,
    status: 'Academic Probation',
  },
]
