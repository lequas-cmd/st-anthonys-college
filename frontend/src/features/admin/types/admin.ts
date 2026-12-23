export interface LookupDepartment {
  department_id: number
  code: string
  name: string
  head_staff_id?: number | null
  created_at?: string
}

export interface LookupProgram {
  id: number
  code: string
  name: string
  department?: string | null
  department_id?: number | null
  department_name?: string | null
  department_code?: string | null
  qualification_level?: string | null
  duration_years?: number | null
  description?: string | null
  is_active: number
}

export interface AcademicYear {
  id: number
  name: string
  starts_on: string | null
  ends_on: string | null
  is_current: number
}

export interface Semester {
  id: number
  academic_year_id: number
  name: string
  starts_on: string | null
  ends_on: string | null
  is_current: number
  academic_year_name?: string | null
}

export interface ClassGroup {
  class_group_id: number
  program_id: number
  academic_year_id: number
  level_number: number
  section_code: string
  group_name: string
  capacity?: number | null
  status?: string
  program_name?: string | null
  program_code?: string | null
  academic_year_name?: string | null
}

export interface CourseItem {
  id: number
  code: string
  title: string
  description?: string | null
  credit_hours: number
  program_id?: number | null
  level_number?: number | null
  is_active: number
}

export interface CourseOffering {
  id: number
  course_id: number
  teacher_id: number | null
  semester_id: number
  section: string
  room?: string | null
  room_id?: number | null
  capacity?: number | null
  status?: string
  lab_required?: number
  course_code?: string
  course_title?: string
  semester_name?: string
  teacher_first?: string | null
  teacher_last?: string | null
  teacher_name?: string | null
  room_name?: string | null
  room_code?: string | null
}

export interface RoomItem {
  room_id: number
  room_code: string
  room_name: string
  room_type: string
  building?: string | null
  floor_label?: string | null
  capacity?: number | null
  status?: string
  notes?: string | null
}

export interface StudentRecord {
  id: number
  userId?: number
  studentNumber: string
  firstName: string
  middleName?: string | null
  lastName: string
  name: string
  program: string
  programId?: number | null
  programDepartment?: string | null
  departmentId?: number | null
  departmentName?: string | null
  departmentCode?: string | null
  enrollmentYear?: number | null
  classGroupId?: number | null
  classGroupName?: string | null
  dateOfBirth?: string | null
  gender?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  status: string
  photoUrl?: string | null
  createdAt?: string
}

export interface StaffRecord {
  id: number
  userId?: number
  employeeNumber: string
  firstName: string
  lastName: string
  name: string
  department: string
  departmentId?: number | null
  departmentCode?: string | null
  phone?: string | null
  email?: string | null
  hireDate?: string | null
  status: string
  photoUrl?: string | null
  createdAt?: string
}

export interface AdminOverviewResponse {
  kpis: {
    students: number
    staff: number
    activeCourses: number
    todayAttendanceRate: number | null
  }
  upcomingExams: Array<{
    scheduleId: number
    examDate: string
    startsAt: string
    endsAt: string
    status: string
    assessmentTitle: string
    assessmentType: string
    courseCode: string
    courseTitle: string
    room: string | null
  }>
  upcomingEvents: Array<{
    eventId: number
    title: string
    eventType: string
    startsAt: string
    endsAt: string | null
    location: string | null
  }>
  recentActivity: Array<{
    id: number
    action: string
    entityType: string | null
    entityId: number | null
    createdAt: string
    actor: string | null
  }>
}

export interface LookupsResponse {
  programs: LookupProgram[]
  departments: LookupDepartment[]
  academicYears: AcademicYear[]
  semesters: Semester[]
  classGroups: ClassGroup[]
  teachers: Array<{
    id: number
    employee_number: string
    first_name: string
    last_name: string
    name: string
    department: string | null
    department_id: number | null
  }>
  courses: CourseItem[]
  offerings: CourseOffering[]
  rooms: RoomItem[]
  assessments: Array<{
    id: number
    offering_id: number
    title: string
    assessment_type: string
    max_score: number
    course_code: string
    section: string
  }>
  roles: Array<{ role_id: number; role_code: string; role_name: string }>
  leaveTypes: Array<{ leave_type_id: number; type_name: string; is_paid: number }>
  students: Array<{
    id: number
    student_number: string
    first_name: string
    last_name: string
    name: string
    program: string | null
    program_id: number | null
  }>
}
