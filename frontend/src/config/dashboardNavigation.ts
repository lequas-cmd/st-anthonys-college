import type { Role } from '../types/dashboard'

export type DashboardNavItem = {
  label: string
  to?: string
  exact?: boolean
  description?: string
  items?: DashboardNavItem[]
}

export const dashboardNavigation: Record<Role, DashboardNavItem[]> = {
  admin: [
    { label: 'Overview', to: '/dashboard/admin/overview', exact: true },
    { label: 'Students', to: '/dashboard/admin/students' },
    { label: 'Staff', to: '/dashboard/admin/staff' },
    {
      label: 'Academics',
      items: [
        { label: 'Academic Structure', to: '/dashboard/admin/academic-structure' },
        { label: 'Academic Calendar', to: '/dashboard/admin/calendar' },
        { label: 'Enrollment', to: '/dashboard/admin/enrollment' },
        { label: 'Timetable', to: '/dashboard/admin/timetable' },
        { label: 'Attendance', to: '/dashboard/admin/attendance' },
        { label: 'Assessments & Grades', to: '/dashboard/admin/assessments' },
      ],
    },
    {
      label: 'Communication',
      items: [
        { label: 'Announcements', to: '/dashboard/admin/announcements' },
        { label: 'Resources & Documents', to: '/dashboard/admin/resources' },
      ],
    },
    { label: 'Reports', to: '/dashboard/admin/reports' },
    { label: 'Settings', to: '/dashboard/admin/system' },
  ],
  teacher: [
    { label: 'Overview', to: '/dashboard/teacher/overview', exact: true },
    { label: 'My Classes', to: '/dashboard/teacher/classes' },
    { label: 'Schedule & Attendance', to: '/dashboard/teacher/schedule-attendance' },
    { label: 'Assessments & Grades', to: '/dashboard/teacher/assessments' },
    { label: 'Students', to: '/dashboard/teacher/students' },
    { label: 'Reports', to: '/dashboard/teacher/reports' },
    { label: 'Teaching Resources', to: '/dashboard/teacher/resources' },
    { label: 'Announcements', to: '/dashboard/teacher/announcements' },
    { label: 'My Profile', to: '/dashboard/teacher/profile' },
  ],
  student: [
    { label: 'Overview', to: '/dashboard/student/overview', exact: true },
    { label: 'My Courses', to: '/dashboard/student/courses' },
    { label: 'Grade Report', to: '/dashboard/student/grades' },
    { label: 'Schedule', to: '/dashboard/student/schedule' },
    { label: 'Attendance', to: '/dashboard/student/attendance' },
    { label: 'Resources', to: '/dashboard/student/resources' },
    { label: 'Announcements', to: '/dashboard/student/announcements' },
    { label: 'Progress', to: '/dashboard/student/progress' },
    { label: 'Transcript', to: '/dashboard/student/transcript' },
    { label: 'Profile', to: '/dashboard/student/profile' },
    { label: 'Documents & Services', to: '/dashboard/student/documents' },
  ],
}
