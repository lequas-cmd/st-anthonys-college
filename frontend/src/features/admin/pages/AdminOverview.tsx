import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  IconAlertTriangle,
  IconAward,
  IconBooks,
  IconBuilding,
  IconBuildingCommunity,
  IconCalendarEvent,
  IconClipboardCheck,
  IconClock,
  IconSchool,
  IconSpeakerphone,
  IconUserCheck,
  IconUsers,
} from '@tabler/icons-react'
import {
  ErrorAlert,
  LoadingState,
  PageHeader,
  PlaceholderBadge,
  SimpleBarChart,
  SimpleLineChart,
  StatCard,
  StatusBadge,
} from '../components/AdminUI'
import { PLACEHOLDER_ENROLLMENT_TRENDS } from '../data/placeholders'
import { adminApi, formatDate, formatDateTime } from '../services/adminApi'
import type { AdminOverviewResponse, LookupsResponse, StudentRecord } from '../types/admin'
import { getLocaleAwarePath } from '../../../i18n/locale'

const formatAction = (action: string) =>
  action.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())

export default function AdminOverview() {
  const location = useLocation()
  const path = (to: string) => getLocaleAwarePath(to, location.pathname.startsWith('/am/') ? 'am' : 'en')

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null)
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [activeStudentCount, setActiveStudentCount] = useState<number | null>(null)
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [announcements, setAnnouncements] = useState<Array<{ id: number; title: string; status: string; audience: string; published_at: string | null; created_at: string }>>([])
  const [programEnrollment, setProgramEnrollment] = useState<Array<{ program: string; students: number }>>([])
  const [lowAttendanceCount, setLowAttendanceCount] = useState<number>(0)
  const [pendingLeaveCount, setPendingLeaveCount] = useState<number>(0)
  const [pendingBatchCount, setPendingBatchCount] = useState<number>(0)
  const [passRate, setPassRate] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      adminApi.getOverview(),
      adminApi.get<{ students: StudentRecord[]; total: number }>('/students?limit=6'),
      adminApi.get<{ students: StudentRecord[]; total: number }>('/students?status=active&limit=1'),
      adminApi.getLookups(),
      adminApi.get<{ announcements: Array<{ id: number; title: string; status: string; audience: string; published_at: string | null; created_at: string }> }>('/announcements'),
      adminApi.get<{ enrollment: Array<{ program: string; students: number }> }>('/reports/enrollment'),
      adminApi.get<{ flags: Array<unknown> }>('/attendance/low-flags').catch(() => ({ flags: [] })),
      adminApi.get<{ leaveRequests: Array<{ status: string }> }>('/staff/leave-requests').catch(() => ({ leaveRequests: [] })),
      adminApi.get<{ batches: Array<{ status: string }> }>('/result-approval-batches').catch(() => ({ batches: [] })),
      adminApi.get<{ grades: Array<{ score: number | null; max_score: number }> }>('/grades').catch(() => ({ grades: [] })),
    ])
      .then(([ov, stu, activeStu, lkp, ann, enr, flags, leaves, batches, gradesResp]) => {
        if (!active) return
        setOverview(ov)
        setStudents(stu.students)
        setActiveStudentCount(activeStu.total)
        setLookups(lkp)
        setAnnouncements(ann.announcements.filter((a) => a.status === 'published').slice(0, 4))
        setProgramEnrollment(enr.enrollment.slice(0, 6))
        setLowAttendanceCount(flags.flags.length)
        setPendingLeaveCount(leaves.leaveRequests.filter((l) => l.status === 'pending').length)
        setPendingBatchCount(batches.batches.filter((b) => b.status === 'submitted').length)
        const scored = gradesResp.grades.filter((g) => g.score != null && g.max_score > 0)
        if (scored.length > 0) {
          const passed = scored.filter((g) => (Number(g.score) / Number(g.max_score)) * 100 >= 50).length
          setPassRate(Math.round((passed / scored.length) * 100))
        } else {
          setPassRate(null)
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard overview.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return (
      <div className="page-body">
        <div className="container-xl">
          <PageHeader title="Admin Overview" subtitle="Loading institutional summary..." />
          <LoadingState />
        </div>
      </div>
    )
  }

  const currentYear = lookups?.academicYears.find((item) => item.is_current === 1)
  const currentSemester = lookups?.semesters.find((item) => item.is_current === 1)
  const activePrograms = lookups?.programs.filter((p) => p.is_active === 1).length ?? 0

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Institutional Overview"
          subtitle={
            currentYear
              ? `${currentYear.name}${currentSemester ? ` · ${currentSemester.name}` : ''}`
              : 'Current academic period not configured'
          }
          actions={
            <>
              <Link to={path('/dashboard/admin/students')} className="btn btn-primary btn-sm">
                <IconUsers size={16} className="me-1" /> Register Student
              </Link>
              <Link to={path('/dashboard/admin/announcements')} className="btn btn-outline-primary btn-sm">
                <IconSpeakerphone size={16} className="me-1" /> New Announcement
              </Link>
            </>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        {/* Institutional KPIs */}
        <div className="row row-cards dashboard-kpis">
          <div className="col-sm-6 col-lg-3">
            <StatCard
              label="Total Students"
              value={overview?.kpis.students ?? 0}
              icon={IconSchool}
              color="blue"
              hint={`${activeStudentCount ?? 0} active`}
            />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard
              label="Active Staff"
              value={overview?.kpis.staff ?? 0}
              icon={IconUserCheck}
              color="green"
              hint={`${lookups?.departments.length ?? 0} departments`}
            />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard
              label="Departments & Programs"
              value={`${lookups?.departments.length ?? 0} / ${activePrograms}`}
              icon={IconBuildingCommunity}
              color="azure"
              hint={`${overview?.kpis.activeCourses ?? 0} open course offerings`}
            />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard
              label="Attendance / Pass Rate"
              value={`${overview?.kpis.todayAttendanceRate != null ? `${overview.kpis.todayAttendanceRate}%` : 'N/A'} · ${passRate != null ? `${passRate}%` : 'N/A'}`}
              icon={IconAward}
              color="purple"
              hint="Today attendance · Overall pass rate"
            />
          </div>
        </div>

        <div className="row row-cards dashboard-content-grid">
          {/* Left 8 columns */}
          <div className="col-lg-8 d-flex flex-column gap-3">
            {/* Enrollment & Academic Performance Trends */}
            <div className="row row-cards">
              <div className="col-md-6">
                <div className="card h-100">
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <h2 className="card-title mb-0">Enrollment by Program</h2>
                    <span className="badge bg-green-lt text-green">Live DB</span>
                  </div>
                  <div className="card-body">
                    <SimpleBarChart
                      data={programEnrollment.map((p) => ({ label: p.program, value: Number(p.students) }))}
                    />
                  </div>
                </div>
              </div>
              <div className="col-md-6">
                <div className="card h-100">
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <h2 className="card-title mb-0">Multi-Term Pass Rate Trend</h2>
                    <PlaceholderBadge />
                  </div>
                  <div className="card-body">
                    <SimpleLineChart
                      data={PLACEHOLDER_ENROLLMENT_TRENDS.map((t) => ({ label: t.period, value: t.passRate }))}
                      unit="%"
                      color="#2fb344"
                    />
                    <div className="text-secondary small mt-1">
                      Sample historical trend until multi-term snapshots are enabled.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Today's Activities & Upcoming Events */}
            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h2 className="card-title mb-0">Upcoming Exams &amp; Academic Events</h2>
                <Link to={path('/dashboard/admin/calendar')} className="btn btn-sm btn-ghost-primary">
                  Open Calendar
                </Link>
              </div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-md-6">
                    <h3 className="h5 text-secondary text-uppercase mb-2">Upcoming Examinations</h3>
                    {overview?.upcomingExams.length ? (
                      <div className="list-group list-group-flush">
                        {overview.upcomingExams.map((ex) => (
                          <div className="list-group-item px-0 py-2" key={ex.scheduleId}>
                            <div className="d-flex justify-content-between">
                              <span className="fw-medium">
                                {ex.courseCode} · {ex.assessmentTitle}
                              </span>
                              <StatusBadge status={ex.status} />
                            </div>
                            <div className="text-secondary small">
                              {formatDate(ex.examDate)} · {ex.startsAt}–{ex.endsAt}
                              {ex.room ? ` · ${ex.room}` : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-secondary small">No upcoming examinations scheduled.</div>
                    )}
                  </div>
                  <div className="col-md-6">
                    <h3 className="h5 text-secondary text-uppercase mb-2">Academic Calendar Events</h3>
                    {overview?.upcomingEvents.length ? (
                      <div className="list-group list-group-flush">
                        {overview.upcomingEvents.map((ev) => (
                          <div className="list-group-item px-0 py-2" key={ev.eventId}>
                            <div className="d-flex justify-content-between">
                              <span className="fw-medium">{ev.title}</span>
                              <span className="badge bg-azure-lt text-azure text-uppercase">{ev.eventType}</span>
                            </div>
                            <div className="text-secondary small">
                              {formatDateTime(ev.startsAt)}
                              {ev.location ? ` · ${ev.location}` : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-secondary small">No upcoming academic calendar events.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Registrations */}
            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h2 className="card-title mb-0">Recently Registered Students</h2>
                <Link to={path('/dashboard/admin/students')} className="btn btn-sm btn-ghost-primary">
                  View Directory
                </Link>
              </div>
              <div className="table-responsive">
                <table className="table table-vcenter card-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Program</th>
                      <th>Enrollment Year</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.length ? (
                      students.map((student) => (
                        <tr key={student.id}>
                          <td>
                            <div className="fw-medium">{student.name}</div>
                            <div className="text-secondary small">{student.studentNumber}</div>
                          </td>
                          <td>{student.program}</td>
                          <td>{student.enrollmentYear ?? '—'}</td>
                          <td>
                            <StatusBadge status={student.status} />
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="text-secondary text-center py-4">
                          No students registered yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Institutional Activity Feed */}
            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h2 className="card-title mb-0">Institutional Activity Feed</h2>
                <Link to={path('/dashboard/admin/system')} className="btn btn-sm btn-ghost-primary">
                  Audit Logs
                </Link>
              </div>
              <div className="table-responsive">
                <table className="table table-vcenter card-table">
                  <thead>
                    <tr>
                      <th>Action</th>
                      <th>Entity</th>
                      <th>Actor</th>
                      <th>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview?.recentActivity.length ? (
                      overview.recentActivity.map((activity) => (
                        <tr key={activity.id}>
                          <td className="fw-medium">{formatAction(activity.action)}</td>
                          <td>
                            {activity.entityType ? `${activity.entityType} #${activity.entityId ?? '—'}` : '—'}
                          </td>
                          <td>{activity.actor ?? 'System'}</td>
                          <td className="text-secondary">{formatDateTime(activity.createdAt)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="text-secondary text-center py-4">
                          No recent audit activity.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right 4 columns */}
          <div className="col-lg-4 d-flex flex-column gap-3">
            {/* Alerts & Administrative Tasks */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title mb-0">Administrative Attention</h2>
              </div>
              <div className="list-group list-group-flush">
                <Link
                  to={path('/dashboard/admin/attendance')}
                  className="list-group-item list-group-item-action d-flex align-items-center justify-content-between"
                >
                  <div className="d-flex align-items-center gap-2">
                    <IconAlertTriangle size={18} className="text-warning" />
                    <span>Low Attendance Flags</span>
                  </div>
                  <span className={`badge ${lowAttendanceCount > 0 ? 'bg-red-lt text-red' : 'bg-green-lt text-green'}`}>
                    {lowAttendanceCount}
                  </span>
                </Link>
                <Link
                  to={path('/dashboard/admin/assessments')}
                  className="list-group-item list-group-item-action d-flex align-items-center justify-content-between"
                >
                  <div className="d-flex align-items-center gap-2">
                    <IconClipboardCheck size={18} className="text-azure" />
                    <span>Submitted Grade Batches</span>
                  </div>
                  <span className={`badge ${pendingBatchCount > 0 ? 'bg-yellow-lt text-yellow' : 'bg-secondary-lt'}`}>
                    {pendingBatchCount}
                  </span>
                </Link>
                <Link
                  to={path('/dashboard/admin/staff')}
                  className="list-group-item list-group-item-action d-flex align-items-center justify-content-between"
                >
                  <div className="d-flex align-items-center gap-2">
                    <IconUserCheck size={18} className="text-blue" />
                    <span>Pending Staff Leave Requests</span>
                  </div>
                  <span className={`badge ${pendingLeaveCount > 0 ? 'bg-yellow-lt text-yellow' : 'bg-secondary-lt'}`}>
                    {pendingLeaveCount}
                  </span>
                </Link>
              </div>
            </div>

            {/* Published Announcements */}
            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h2 className="card-title mb-0">Recent Announcements</h2>
                <Link to={path('/dashboard/admin/announcements')} className="btn btn-sm btn-ghost-primary">
                  Manage
                </Link>
              </div>
              <div className="list-group list-group-flush">
                {announcements.length ? (
                  announcements.map((announcement) => (
                    <div className="list-group-item" key={announcement.id}>
                      <div className="d-flex justify-content-between align-items-start gap-2">
                        <div className="fw-medium">{announcement.title}</div>
                        <span className="badge bg-blue-lt text-blue text-uppercase">{announcement.audience}</span>
                      </div>
                      <div className="text-secondary small mt-1">
                        {formatDate(announcement.published_at ?? announcement.created_at)}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="card-body text-secondary small">No published announcements available.</div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title mb-0">Quick Actions</h2>
              </div>
              <div className="list-group list-group-flush dashboard-actions-list">
                <Link to={path('/dashboard/admin/students')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconUsers size={18} className="text-blue" /> Register or Manage Students
                </Link>
                <Link to={path('/dashboard/admin/staff')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconUserCheck size={18} className="text-green" /> Add Staff &amp; Assignments
                </Link>
                <Link to={path('/dashboard/admin/academic-structure')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconBuilding size={18} className="text-azure" /> Departments, Programs &amp; Courses
                </Link>
                <Link to={path('/dashboard/admin/enrollment')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconBooks size={18} className="text-purple" /> Course Enrollment &amp; Add/Drop
                </Link>
                <Link to={path('/dashboard/admin/timetable')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconClock size={18} className="text-orange" /> Timetable &amp; Room Builder
                </Link>
                <Link to={path('/dashboard/admin/calendar')} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <IconCalendarEvent size={18} className="text-teal" /> Academic Calendar &amp; Exams
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
