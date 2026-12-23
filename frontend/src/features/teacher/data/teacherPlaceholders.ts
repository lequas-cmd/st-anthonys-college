/**
 * Centralized Placeholder Data Adapter for Teacher Dashboard
 * ----------------------------------------------------------
 * Strictly isolated sample datasets ONLY for features that do not yet have
 * teacher-scoped backend tables or API endpoints (e.g., teaching resource
 * repository, multi-term historical comparisons, and teacher intervention notes).
 *
 * UI consumers must always label these with PlaceholderBanner / PlaceholderBadge
 * and must NEVER allow placeholder write actions to pretend records were saved.
 */

export interface PlaceholderTeachingResource {
  id: string
  title: string
  category: 'Course Material' | 'Training Manual' | 'Worksheet' | 'Practical Guide' | 'Examination Guideline'
  courseCode: string
  updatedAt: string
  fileFormat: string
}

export const PLACEHOLDER_TEACHING_RESOURCES: PlaceholderTeachingResource[] = [
  {
    id: 'res-1',
    title: 'Week 1–4 Lecture Slides & Reading Pack',
    category: 'Course Material',
    courseCode: 'CS-101',
    updatedAt: '2026-11-12',
    fileFormat: 'PDF',
  },
  {
    id: 'res-2',
    title: 'Clinical Skills Laboratory Practical Guide',
    category: 'Practical Guide',
    courseCode: 'NUR-102',
    updatedAt: '2026-11-18',
    fileFormat: 'PDF',
  },
  {
    id: 'res-3',
    title: 'Midterm Problem Set & Practice Worksheet',
    category: 'Worksheet',
    courseCode: 'ACC-101',
    updatedAt: '2026-11-24',
    fileFormat: 'DOCX',
  },
  {
    id: 'res-4',
    title: 'Final Examination Format & Invigilation Guidelines',
    category: 'Examination Guideline',
    courseCode: 'ALL',
    updatedAt: '2026-11-29',
    fileFormat: 'PDF',
  },
]

export interface PlaceholderTermComparison {
  term: string
  avgAttendance: number
  avgGrade: number
}

export const PLACEHOLDER_TERM_COMPARISONS: PlaceholderTermComparison[] = [
  { term: '2023/24 S1', avgAttendance: 86, avgGrade: 72 },
  { term: '2023/24 S2', avgAttendance: 88, avgGrade: 74 },
  { term: '2024/25 S1', avgAttendance: 90, avgGrade: 76 },
]

export const DEFAULT_GRADING_WEIGHTS_REFERENCE = [
  { component: 'Quiz', weight: 10 },
  { component: 'Test 1', weight: 10 },
  { component: 'Assignment', weight: 20 },
  { component: 'Test 2', weight: 20 },
  { component: 'Final Examination', weight: 40 },
]
