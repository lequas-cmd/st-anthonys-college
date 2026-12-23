import { apiRequest } from '../../../services/api'
import type {
  TeacherAnnouncement,
  TeacherAttendanceSession,
  TeacherDashboardResponse,
  TeacherGradeRow,
  TeacherGradingScale,
  TeacherTimetableEntry,
} from '../types/teacher'

export const teacherApi = {
  getDashboard: () => apiRequest<TeacherDashboardResponse>('/dashboard/teacher'),

  getClassDetail: (classId: number) =>
    apiRequest<{
      id: number
      course_code: string
      course_title: string
      section: string
      room: string | null
      semester_name: string
      roster: Array<{
        student_id: number
        student_number: string
        first_name: string
        last_name: string
        program: string
      }>
      assessments: Array<{
        assessment_id: number
        title: string
        assessment_type: string
        max_score: number
        weight_percent: number
        due_date: string | null
        grade_id: number | null
        student_id: number | null
        score: number | null
        locked_at: string | null
        feedback: string | null
      }>
    }>(`/dashboard/teacher/classes/${classId}`),

  getTimetable: () => apiRequest<{ entries: TeacherTimetableEntry[] }>('/dashboard/teacher/timetable'),

  getAttendanceSessions: (offeringId: number) =>
    apiRequest<{ sessions: TeacherAttendanceSession[] }>(
      `/dashboard/teacher/attendance/sessions?offering_id=${offeringId}`,
    ),

  createAttendanceSession: (classId: number, payload: { session_date: string; topic?: string | null }) =>
    apiRequest<{ sessionId: number }>(`/dashboard/teacher/classes/${classId}/attendance/sessions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAttendanceSession: (sessionId: number, payload: { session_date?: string; topic?: string | null }) =>
    apiRequest<{ updated: boolean }>(`/dashboard/teacher/attendance/sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  saveAttendanceRecords: (
    sessionId: number,
    records: Array<{ student_id: number; status: 'present' | 'absent' | 'late' | 'excused'; note?: string }>,
  ) =>
    apiRequest<{ updated: boolean; count: number }>(
      `/dashboard/teacher/attendance/sessions/${sessionId}/records`,
      {
        method: 'PUT',
        body: JSON.stringify({ records }),
      },
    ),

  createAssessment: (
    classId: number,
    payload: {
      title: string
      assessment_type: string
      max_score: number
      weight_percent: number
      due_date?: string | null
      published?: boolean
    },
  ) =>
    apiRequest<{ assessmentId: number }>(`/dashboard/teacher/classes/${classId}/assessments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAssessment: (
    assessmentId: number,
    payload: {
      title?: string
      assessment_type?: string
      max_score?: number
      weight_percent?: number
      due_date?: string | null
      published?: boolean
    },
  ) =>
    apiRequest<{ updated: boolean }>(`/dashboard/teacher/assessments/${assessmentId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteAssessment: (assessmentId: number) =>
    apiRequest<{ deleted: boolean }>(`/dashboard/teacher/assessments/${assessmentId}`, {
      method: 'DELETE',
    }),

  getGrades: (offeringId: number) =>
    apiRequest<{ grades: TeacherGradeRow[] }>(`/dashboard/teacher/grades?offering_id=${offeringId}`),

  ensureGradeRow: (classId: number, assessmentId: number, studentId: number) =>
    apiRequest<{ gradeId: number }>(`/dashboard/teacher/classes/${classId}/grades`, {
      method: 'POST',
      body: JSON.stringify({ assessment_id: assessmentId, student_id: studentId }),
    }),

  updateGrade: (gradeId: number, payload: { score: number; feedback?: string | null; lock?: boolean }) =>
    apiRequest<{ updated: boolean; grade_id: number; score: number }>(`/dashboard/grades/${gradeId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  submitResultBatch: (offeringId: number, gradeIds: number[]) =>
    apiRequest<{ batchId: number }>('/dashboard/teacher/result-approval-batches', {
      method: 'POST',
      body: JSON.stringify({ offering_id: offeringId, grade_ids: gradeIds }),
    }),

  getGradingScales: () => apiRequest<{ gradingScales: TeacherGradingScale[] }>('/dashboard/teacher/grading-scales'),

  getAnnouncements: () => apiRequest<{ announcements: TeacherAnnouncement[] }>('/dashboard/teacher/announcements'),

  createClassAnnouncement: (classId: number, payload: { title: string; body: string }) =>
    apiRequest<{ id: number; title: string; body: string }>(`/dashboard/teacher/classes/${classId}/announcements`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAnnouncement: (id: number, payload: { title?: string; body?: string; status?: string }) =>
    apiRequest<{ updated: boolean }>(`/dashboard/teacher/announcements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteAnnouncement: (id: number) =>
    apiRequest<{ deleted: boolean }>(`/dashboard/teacher/announcements/${id}`, {
      method: 'DELETE',
    }),

  updateProfile: (payload: { phone?: string | null; email?: string | null }) =>
    apiRequest<{ updated: boolean }>('/dashboard/teacher/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  changePassword: (password: string) =>
    apiRequest<{ changed: boolean }>('/dashboard/teacher/profile/password', {
      method: 'PUT',
      body: JSON.stringify({ password }),
    }),
}
