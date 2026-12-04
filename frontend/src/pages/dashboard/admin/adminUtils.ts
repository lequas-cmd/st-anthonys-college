export type AdminStudent = {
  id?: number;
  student_number: string;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
  program: string | null;
  program_id?: number | null;
  enrollment_year: number | null;
  class_group_id?: number | null;
  date_of_birth?: string | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  status?: string | null;
  photo_url?: string | null;
};

export type AdminDashboardResponse = {
  totals: { students: number; teachers: number; users: number };
  students: AdminStudent[];
};

export type AdminTab =
  | "overview"
  | "students"
  | "faculty"
  | "academics"
  | "attendance"
  | "exams"
  | "documents"
  | "usersroles"
  | "programs"
  | "reports"
  | "announcements"
  | "settings";

export type AdminLookups = {
  programs: Array<{ id: number; code: string; name: string; department?: string; qualification_level?: string }>;
  departments: Array<{ department_id: number; code: string; name: string }>;
  academicYears: Array<{ id: number; name: string; starts_on: string; ends_on: string; is_current: number }>;
  semesters: Array<{ id: number; academic_year_id: number; name: string; starts_on: string; ends_on: string; is_current: number; academic_year_name?: string }>;
  classGroups: Array<{ class_group_id: number; program_id: number; academic_year_id: number; level_number: number; section_code: string; group_name: string; program_name?: string; program_code?: string; academic_year_name?: string }>;
  teachers: Array<{ id: number; employee_number: string; first_name: string; last_name: string; name: string; department?: string; department_id?: number }>;
  courses: Array<{ id: number; code: string; title: string; program_id?: number; credit_hours: number }>;
  offerings: Array<{ id: number; course_id: number; teacher_id: number; semester_id: number; section: string; course_code: string; course_title: string; semester_name: string; teacher_name: string }>;
  rooms: Array<{ room_id: number; room_code: string; room_name: string; room_type: string; building?: string; capacity?: number }>;
  assessments: Array<{ id: number; offering_id: number; title: string; assessment_type: string; max_score: number; course_code?: string; section?: string }>;
  roles: Array<{ role_id: number; role_code: string; role_name: string }>;
  leaveTypes: Array<{ leave_type_id: number; type_name: string; is_paid: number }>;
  students: Array<{ id: number; student_number: string; first_name: string; last_name: string; name: string; program?: string; program_id?: number }>;
};

export const levelFromEnrollmentYear = (year: number | null) => {
  if (!year) return "Level N/A";
  const academicLevel = Math.max(1, new Date().getFullYear() - Number(year) + 1);
  return `Level ${academicLevel}`;
};
