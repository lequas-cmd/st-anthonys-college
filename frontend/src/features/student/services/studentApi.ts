import { apiRequest } from '../../../services/api'
import type { StudentAttendanceResponse,StudentCourse,StudentCourseResult,StudentExam,StudentGradesResponse,StudentHomeResponse,StudentAnnouncement,StudentProfile,StudentTerm,StudentTranscript,StudentTimetableEntry } from '../types/student'
export const studentApi={
 getHome:()=>apiRequest<StudentHomeResponse>('/dashboard/student/home'),
 getProfile:()=>apiRequest<{student:StudentProfile;term:StudentTerm|null;attendance_threshold:number;attendance_percentage:number|null;editable_fields:string[]}>('/dashboard/student/profile'),
 updateProfile:(payload:{phone?:string|null;email?:string|null})=>apiRequest<{updated:boolean}>('/dashboard/student/profile',{method:'PUT',body:JSON.stringify(payload)}),
 changePassword:(password:string)=>apiRequest<{changed:boolean}>('/dashboard/student/profile/password',{method:'PUT',body:JSON.stringify({password})}),
 markAnnouncementRead:(id:number)=>apiRequest<{read:boolean}>(`/dashboard/student/announcements/${id}/read`,{method:'POST'}),
 getCourses:(semesterId?:number)=>apiRequest<{courses:StudentCourse[];term:StudentTerm|null}>(`/dashboard/student/courses${semesterId?`?semester_id=${semesterId}`:''}`),
 getCourseDetail:(offeringId:number)=>apiRequest<{course:StudentCourse;timetable:StudentTimetableEntry[];grades:StudentCourseResult['assessments'];summary:{percent:number|null;letter_grade:string|null;grade_point:number|null;weighted:boolean;assessments_count:number}|null}>(`/dashboard/student/courses/${offeringId}`),
 getGrades:(semesterId?:number)=>apiRequest<StudentGradesResponse>(`/dashboard/student/grades${semesterId?`?semester_id=${semesterId}`:''}`),
 getAttendance:()=>apiRequest<StudentAttendanceResponse>('/dashboard/student/attendance'),
 getTimetable:()=>apiRequest<{entries:StudentTimetableEntry[];weekdays:string[]}>('/dashboard/student/timetable'),
 getExams:()=>apiRequest<{exams:StudentExam[];upcoming:StudentExam[]}>('/dashboard/student/exams'),
 getAnnouncements:()=>apiRequest<{announcements:StudentAnnouncement[];unread_count:number}>('/dashboard/student/announcements'),
 getTranscript:()=>apiRequest<StudentTranscript>('/dashboard/student/transcript'),
}
