import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  IconAlertTriangle,
  IconBooks,
  IconCalendarEvent,
  IconChartBar,
  IconClipboardCheck,
  IconClock,
  IconSchool,
  IconUsers,
} from '@tabler/icons-react'
import {
  ErrorAlert,
  LoadingState,
  PageHeader,
  SimpleBarChart,
  StatCard,
  StatusBadge,
} from '../../admin/components/AdminUI'
import { formatDate } from '../../admin/services/adminApi'
import { getLocaleAwarePath } from '../../../i18n/locale'
import { getTodayShortName, matchesWeekday } from '../../../utils/weekday'
import { teacherApi } from '../services/teacherApi'
import type { TeacherDashboardResponse, TeacherTimetableEntry } from '../types/teacher'

export default function TeacherOverview() {
  const location = useLocation()
  const path = (to: string) => getLocaleAwarePath(to, location.pathname.startsWith('/am/') ? 'am' : 'en')

  const [data, setData] = useState<TeacherDashboardResponse | null>(null)
  const [timetable, setTimetable] = useState<TeacherTimetableEntry[]>([])
  const [todaySessionsByOffering, setTodaySessionsByOffering] = useState<Record<number, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const todayIso = new Date().toISOString().slice(0, 10)

    Promise.all([teacherApi.getDashboard(), teacherApi.getTimetable()])
      .then(async ([dash, tt]) => {
        if (!active) return
        setData(dash)
        setTimetable(tt.entries ?? [])

        const sessionChecks = await Promise.all(
          (dash.classes ?? []).map((cls) =>
            teacherApi
              .getAttendanceSessions(cls.id)
              .then((res) => ({
                id: cls.id,
                submittedToday: res.sessions.some((s) => String(s.session_date).slice(0, 10) === todayIso),
              }))
              .catch(() => ({ id: cls.id, submittedToday: false })),
          ),
        )
        if (!active) return
        const map: Record<number, boolean> = {}
        for (const item of sessionChecks) map[item.id] = item.submittedToday
        setTodaySessionsByOffering(map)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load teacher overview.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const todayShort = getTodayShortName()

  const todaysSchedule = useMemo(
    () => timetable.filter((e) => matchesWeekday(e.weekday, todayShort)),
    [timetable, todayShort],
  )

  const stats = useMemo(() => {
    if (!data) {
      return {
        assignedClasses: 0,
        assignedCourses: 0,
        totalStudents: 0,
        attendanceRate: null as number | null,
        pendingAssessments: 0,
        unpublishedGrades: 0,
      }
    }
    const classes = data.classes ?? []
    const assignedClasses = classes.length
    const assignedCourses = new Set(classes.map((c) => c.course_code)).size
    const uniqueStudents = new Set(classes.flatMap((c) => c.roster?.map((s) => s.id) ?? [])).size

    const submittedTodayCount = classes.filter((c) => todaySessionsByOffering[c.id]).length
    const attendanceRate =
      assignedClasses > 0 ? Math.round((submittedTodayCount / assignedClasses) * 100) : null

    const pendingAssessments = classes.reduce((sum, c) => sum + (c.pending_grades || 0), 0)
    const unpublishedGrades = classes.reduce(
      (sum, c) =>
        sum +
        (c.roster ?? []).reduce(
          (rSum, stu) =>
            rSum + Object.values(stu.grades ?? {}).filter((g) => g.value != null && !g.locked_at).length,
          0,
        ),
      0,
    )

    return {
      assignedClasses,
      assignedCourses,
      totalStudents: uniqueStudents,
      attendanceRate,
      pendingAssessments,
      unpublishedGrades,
    }
  }, [data, todaySessionsByOffering])

  const studentsNeedingAttention = useMemo(() => {
    if (!data) return []
    const flagged: Array<{
      studentId: number
      name: string
      studentNumber: string
      courseCode: string
      classId: number
      attendancePct: number
      gradeValue: number | null
      reason: string
    }> = []
    for (const cls of data.classes ?? []) {
      for (const stu of cls.roster ?? []) {
        const lowAtt = stu.attendance_pct > 0 && stu.attendance_pct < 75
        const lowGrade = stu.current_grade_value != null && stu.current_grade_value > 0 && stu.current_grade_value < 50
        if (lowAtt || lowGrade) {
          flagged.push({
            studentId: stu.id,
            name: `${stu.first_name} ${stu.last_name}`,
            studentNumber: stu.student_number,
            courseCode: cls.course_code,
            classId: cls.id,
            attendancePct: stu.attendance_pct,
            gradeValue: stu.current_grade_value,
            reason: lowAtt && lowGrade ? 'Low attendance & failing grade' : lowAtt ? 'Repeated absences' : 'Low academic score',
          })
        }
      }
    }
    return flagged.slice(0, 8)
  }, [data])

  const classAverages = useMemo(() => {
    if (!data) return []
    return (data.classes ?? []).map((cls) => {
      const graded = (cls.roster ?? []).filter((s) => s.current_grade_value != null && s.current_grade_value > 0)
      const avg = graded.length
        ? Math.round(graded.reduce((sum, s) => sum + (s.current_grade_value ?? 0), 0) / graded.length)
        : 0
      return { label: `${cls.course_code} (Sec ${cls.section})`, value: avg }
    })
  }, [data])

  const upcomingDeadlines = useMemo(() => {
    if (!data) return []
    const items: Array<{ classId: number; courseCode: string; title: string; dueDate: string }> = []
    for (const cls of data.classes ?? []) {
      for (const a of cls.assessments ?? []) {
        if (a.due_date) {
          items.push({ classId: cls.id, courseCode: cls.course_code, title: a.title, dueDate: a.due_date })
        }
      }
    }
    return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5)
  }, [data])

  if (loading) {
    return (
      <div className="page-body">
        <div className="container-xl">
          <PageHeader title="Teacher Overview" subtitle="Loading your teaching workspace..." />
          <LoadingState />
        </div>
      </div>
    )
  }

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title={`Welcome, ${data?.teacher?.first_name ?? 'Instructor'} ${data?.teacher?.last_name ?? ''}`}
          subtitle={`${data?.teacher?.department ?? 'Academic Affairs'} · Employee ID ${data?.teacher?.employee_number ?? '—'}`}
          actions={
            <>
              <Link to={path('/dashboard/teacher/schedule-attendance')} className="btn btn-primary btn-sm">
                <IconClipboardCheck size={16} className="me-1" /> Record Attendance
              </Link>
              <Link to={path('/dashboard/teacher/assessments')} className="btn btn-outline-primary btn-sm">
                <IconBooks size={16} className="me-1" /> Enter Grades
              </Link>
            </>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        {/* Clickable KPI Cards */}
        <div className="row row-cards dashboard-kpis mb-3">
          <div className="col-sm-6 col-lg-4 col-xl-2">
            <Link to={path('/dashboard/teacher/classes')} className="text-decoration-none">
              <StatCard label="Assigned Classes" value={stats.assignedClasses} icon={IconSchool} color="blue" />
            </Link>
          </div>
          <div className="col-sm-6 col-lg-4 col-xl-2">
            <Link to={path('/dashboard/teacher/classes')} className="text-decoration-none">
              <StatCard label="Assigned Courses" value={stats.assignedCourses} icon={IconBooks} color="azure" />
            </Link>
          </div>
          <div className="col-sm-6 col-lg-4 col-xl-2">
            <Link to={path('/dashboard/teacher/students')} className="text-decoration-none">
              <StatCard label="Students Taught" value={stats.totalStudents} icon={IconUsers} color="green" />
            </Link>
          </div>
          <div className="col-sm-6 col-lg-4 col-xl-2">
            <Link to={path('/dashboard/teacher/schedule-attendance')} className="text-decoration-none">
              <StatCard
                label="Today's Attendance"
                value={stats.attendanceRate != null ? `${stats.attendanceRate}%` : '—'}
                icon={IconClipboardCheck}
                color="teal"
              />
            </Link>
          </div>
          <div className="col-sm-6 col-lg-4 col-xl-2">
            <Link to={path('/dashboard/teacher/assessments')} className="text-decoration-none">
              <StatCard label="Pending Marks" value={stats.pendingAssessments} icon={IconClock} color="orange" />
            </Link>
          </div>
          <div className="col-sm-6 col-lg-4 col-xl-2">
            <Link to={path('/dashboard/teacher/assessments')} className="text-decoration-none">
              <StatCard label="Draft / Unlocked" value={stats.unpublishedGrades} icon={IconAlertTriangle} color="purple" />
            </Link>
          </div>
        </div>

        <div className="row row-cards dashboard-content-grid">
          <div className="col-lg-8 d-flex flex-column gap-3">
            {/* Today's Teaching Schedule */}
            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h2 className="card-title mb-0">Today&apos;s Teaching Schedule ({todayShort})</h2>
                <Link to={path('/dashboard/teacher/schedule-attendance')} className="btn btn-sm btn-ghost-primary">
                  Full Calendar
                </Link>
              </div>
              <div className="table-responsive">
                <table className="table table-vcenter card-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Course &amp; Section</th>
                      <th>Room</th>
                      <th>Attendance</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {todaysSchedule.length ? (
                      todaysSchedule.map((slot) => {
                        const submitted = Boolean(todaySessionsByOffering[slot.offering_id])
                        return (
                          <tr key={slot.id}>
                            <td className="fw-semibold">
                              {String(slot.starts_at ?? '').slice(0, 5)} – {String(slot.ends_at ?? '').slice(0, 5)}
                            </td>
                            <td>
                              <div className="fw-medium">
                                {slot.course_code} · {slot.course_title}
                              </div>
                              <div className="text-secondary small">Section {slot.section}</div>
                            </td>
                            <td>{slot.room_name || slot.room || 'TBA'}</td>
                            <td>
                              <StatusBadge status={submitted ? 'present' : 'pending'} />
                            </td>
                            <td className="text-end">
                              <Link
                                to={path(`/dashboard/teacher/schedule-attendance?offering=${slot.offering_id}`)}
                                className="btn btn-sm btn-outline-primary"
                              >
                                {submitted ? 'Review' : 'Take Attendance'}
                              </Link>
                            </td>
                          </tr>
                        )
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="text-secondary text-center py-4">
                          No classes scheduled for {todayShort}. View the full weekly timetable in Schedule &amp; Attendance.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Student Performance Summary */}
            <div className="row row-cards">
              <div className="col-md-5">
                <div className="card h-100">
                  <div className="card-header">
                    <h2 className="card-title mb-0">Class Performance Average</h2>
                  </div>
                  <div className="card-body">
                    <SimpleBarChart data={classAverages} unit="%" color="#206bc4" />
                  </div>
                </div>
              </div>
              <div className="col-md-7">
                <div className="card h-100">
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <h2 className="card-title mb-0">Students Requiring Attention</h2>
                    <Link to={path('/dashboard/teacher/students')} className="btn btn-sm btn-ghost-primary">
                      All Students
                    </Link>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-sm table-vcenter card-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Course</th>
                          <th>Attendance</th>
                          <th>Alert</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentsNeedingAttention.length ? (
                          studentsNeedingAttention.map((s) => (
                            <tr key={`${s.classId}-${s.studentId}`}>
                              <td>
                                <div className="fw-medium">{s.name}</div>
                                <div className="text-secondary small">{s.studentNumber}</div>
                              </td>
                              <td>{s.courseCode}</td>
                              <td>{s.attendancePct}%</td>
                              <td>
                                <span className="badge bg-red-lt text-red">{s.reason}</span>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="text-secondary text-center py-4">
                              No early-warning flags detected in your classes.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right 4 columns */}
          <div className="col-lg-4 d-flex flex-column gap-3">
            {/* Pending Tasks */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title mb-0">Pending Tasks</h2>
              </div>
              <div className="list-group list-group-flush">
                <Link
                  to={path('/dashboard/teacher/schedule-attendance')}
                  className="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                >
                  <span>Classes needing today&apos;s attendance</span>
                  <span className="badge bg-yellow-lt text-yellow">
                    {(data?.classes ?? []).filter((c) => !todaySessionsByOffering[c.id]).length}
                  </span>
                </Link>
                <Link
                  to={path('/dashboard/teacher/assessments')}
                  className="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                >
                  <span>Assessments awaiting grading</span>
                  <span className="badge bg-orange-lt text-orange">{stats.pendingAssessments}</span>
                </Link>
                <Link
                  to={path('/dashboard/teacher/assessments')}
                  className="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                >
                  <span>Draft grades awaiting submission</span>
                  <span className="badge bg-azure-lt text-azure">{stats.unpublishedGrades}</span>
                </Link>
              </div>
            </div>

            {/* Upcoming Assessment Deadlines */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title mb-0">Upcoming Deadlines</h2>
              </div>
              <div className="list-group list-group-flush">
                {upcomingDeadlines.length ? (
                  upcomingDeadlines.map((d, idx) => (
                    <div className="list-group-item" key={`${d.classId}-${idx}`}>
                      <div className="fw-medium">
                        {d.courseCode} · {d.title}
                      </div>
                      <div className="text-secondary small">Due {formatDate(d.dueDate)}</div>
                    </div>
                  ))
                ) : (
                  <div className="card-body text-secondary small">No upcoming assessment deadlines.</div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title mb-0">Quick Actions</h2>
              </div>
              <div className="list-group list-group-flush">
                <Link to={path('/dashboard/teacher/schedule-attendance')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconClipboardCheck size={18} className="text-blue" /> Record Attendance
                </Link>
                <Link to={path('/dashboard/teacher/assessments')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconBooks size={18} className="text-green" /> Enter Assessment Results
                </Link>
                <Link to={path('/dashboard/teacher/classes')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconSchool size={18} className="text-azure" /> View My Classes
                </Link>
                <Link to={path('/dashboard/teacher/schedule-attendance')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconCalendarEvent size={18} className="text-purple" /> View Teaching Schedule
                </Link>
                <Link to={path('/dashboard/teacher/reports')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconChartBar size={18} className="text-orange" /> Generate Class Report
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
