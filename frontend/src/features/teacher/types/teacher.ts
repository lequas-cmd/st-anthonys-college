export interface TeacherProfile {
  id: number
  employee_number: string
  first_name: string
  last_name: string
  department: string
  status: string
  email?: string | null
  phone?: string | null
}

export interface TeacherRosterStudent {
  id: number
  student_number: string
  first_name: string
  last_name: string
  program: string
  attendance_pct: number
  current_grade_value: number | null
  current_grade: string
  grades: Record<
    number,
    {
      grade_id: number
      value: number | null
      locked_at: string | null
      max_score: number
    }
  >
}

export interface TeacherAssessmentSummary {
  id: number
  title: string
  type: string
  max_score: number
  weight: number
  due_date: string | null
  published: boolean
}

export interface TeacherClassSummary {
  id: number
  course_code: string
  course_title: string
  section: string
  room: string | null
  semester_name: string
  student_count: number
  next_class: string
  pending_grades: number
  roster: TeacherRosterStudent[]
  assessments: TeacherAssessmentSummary[]
  announcements: TeacherAnnouncement[]
  timetable: Array<{ day: string; time: string; room: string; course_title: string }>
}

export interface TeacherDashboardResponse {
  teacher: TeacherProfile
  totals: {
    courses: number
    pending_grades: number
    low_attendance: number
    announcements: number
  }
  classes: TeacherClassSummary[]
  announcements: TeacherAnnouncement[]
}

export interface TeacherAnnouncement {
  id: number
  title: string
  body: string
  audience: string
  status?: string
  published_at: string | null
  created_at?: string | null
  created_by?: number | null
  link_url?: string
}

export interface TeacherTimetableEntry {
  id: number
  offering_id: number
  weekday: string
  starts_at: string
  ends_at: string
  room: string | null
  room_id: number | null
  schedule_status: string
  course_code: string
  course_title: string
  section: string
  room_name: string | null
}

export interface TeacherAttendanceSession {
  id: number
  offering_id: number
  session_date: string
  topic: string | null
  recorded_by: number | null
  created_at: string
  course_code: string
  course_title: string
  section: string
}

export interface TeacherGradeRow {
  grade_id: number
  assessment_id: number
  student_id: number
  score: number | null
  feedback: string | null
  published: number
  workflow_status: string
  locked_at: string | null
  graded_at: string | null
  graded_by: number | null
  assessment_title: string
  max_score: number
  weight_percent: number
  offering_id: number
  student_number: string
  first_name: string
  last_name: string
}

export interface TeacherGradingScale {
  scale_id: number
  scale_name: string
  max_gpa: number
  is_default: number
  is_active: number
  rules: Array<{
    rule_id: number
    scale_id: number
    minimum_score: number
    maximum_score: number
    letter_grade: string
    grade_point: number
    is_pass: number
  }>
}
