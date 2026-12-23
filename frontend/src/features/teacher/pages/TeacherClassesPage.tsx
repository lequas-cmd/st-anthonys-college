import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { IconArrowLeft, IconBooks, IconCalendarEvent, IconClipboardCheck, IconSchool, IconUsers } from '@tabler/icons-react'
import {
  DataTable,
  ErrorAlert,
  LoadingState,
  PageHeader,
  PlaceholderBanner,
  SimpleBarChart,
  StatCard,
  StatusBadge,
  type DataColumn,
} from '../../admin/components/AdminUI'
import { formatDate } from '../../admin/services/adminApi'
import { getLocaleAwarePath } from '../../../i18n/locale'
import { PLACEHOLDER_TEACHING_RESOURCES } from '../data/teacherPlaceholders'
import { teacherApi } from '../services/teacherApi'
import type { TeacherAttendanceSession, TeacherClassSummary, TeacherRosterStudent } from '../types/teacher'

export default function TeacherClassesPage() {
  const { classId } = useParams<{ classId?: string }>()
  const location = useLocation()
  const path = (to: string) => getLocaleAwarePath(to, location.pathname.startsWith('/am/') ? 'am' : 'en')

  const [classes, setClasses] = useState<TeacherClassSummary[]>([])
  const [selectedClass, setSelectedClass] = useState<TeacherClassSummary | null>(null)
  const [sessions, setSessions] = useState<TeacherAttendanceSession[]>([])
  const [tab, setTab] = useState<'overview' | 'students' | 'attendance' | 'assessments' | 'reports' | 'resources'>('overview')
  const [search, setSearch] = useState('')
  const [semesterFilter, setSemesterFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadClasses = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const dash = await teacherApi.getDashboard()
      setClasses(dash.classes)
      if (classId) {
        const numericId = Number(classId)
        // Verify ownership via backend endpoint (403 if not assigned to teacher)
        await teacherApi.getClassDetail(numericId)
        const found = dash.classes.find((c) => c.id === numericId) ?? null
        setSelectedClass(found)
        if (found) {
          const sessRes = await teacherApi.getAttendanceSessions(found.id).catch(() => ({ sessions: [] }))
          setSessions(sessRes.sessions)
        }
      } else {
        setSelectedClass(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assigned classes.')
      setSelectedClass(null)
    } finally {
      setLoading(false)
    }
  }, [classId])

  useEffect(() => {
    loadClasses()
  }, [loadClasses])

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase()
    return classes.filter((c) => {
      if (semesterFilter && c.semester_name !== semesterFilter) return false
      if (q) {
        const hay = `${c.course_code} ${c.course_title} ${c.section} ${c.room ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [classes, search, semesterFilter])

  const semesters = useMemo(() => Array.from(new Set(classes.map((c) => c.semester_name))), [classes])

  if (loading) {
    return (
      <div className="page-body">
        <div className="container-xl">
          <PageHeader title="My Classes" subtitle="Loading your assigned classes..." />
          <LoadingState />
        </div>
      </div>
    )
  }

  // Class Detail View
  if (classId && selectedClass) {
    const rosterCols: DataColumn<TeacherRosterStudent>[] = [
      {
        key: 'student',
        label: 'Student',
        sortValue: (r) => `${r.first_name} ${r.last_name}`,
        exportValue: (r) => `${r.student_number} - ${r.first_name} ${r.last_name}`,
        render: (r) => (
          <div>
            <div className="fw-semibold">{r.first_name} {r.last_name}</div>
            <div className="text-secondary small">{r.student_number}</div>
          </div>
        ),
      },
      { key: 'program', label: 'Program', sortValue: (r) => r.program, exportValue: (r) => r.program, render: (r) => r.program },
      {
        key: 'attendance',
        label: 'Attendance',
        sortValue: (r) => r.attendance_pct,
        exportValue: (r) => `${r.attendance_pct}%`,
        render: (r) => (
          <span className={`badge ${r.attendance_pct < 75 ? 'bg-red-lt text-red' : 'bg-green-lt text-green'}`}>
            {r.attendance_pct}%
          </span>
        ),
      },
      {
        key: 'grade',
        label: 'Current Grade',
        sortValue: (r) => r.current_grade_value ?? -1,
        exportValue: (r) => r.current_grade,
        render: (r) => <span className="fw-semibold">{r.current_grade}</span>,
      },
    ]

    const classResources = PLACEHOLDER_TEACHING_RESOURCES.filter(
      (r) => r.courseCode === selectedClass.course_code || r.courseCode === 'ALL',
    )

    return (
      <div className="page-body">
        <div className="container-xl">
          <PageHeader
            title={`${selectedClass.course_code} · ${selectedClass.course_title}`}
            subtitle={`Section ${selectedClass.section} · ${selectedClass.semester_name} · Room ${selectedClass.room ?? 'TBA'}`}
            actions={
              <div className="btn-list">
                <Link to={path('/dashboard/teacher/classes')} className="btn btn-outline-secondary btn-sm">
                  <IconArrowLeft size={15} className="me-1" /> All Classes
                </Link>
                <Link to={path(`/dashboard/teacher/schedule-attendance?offering=${selectedClass.id}`)} className="btn btn-primary btn-sm">
                  <IconClipboardCheck size={15} className="me-1" /> Record Attendance
                </Link>
              </div>
            }
          />

          <ErrorAlert message={error} onDismiss={() => setError('')} />

          <ul className="nav nav-tabs mb-3">
            {([
              ['overview', 'Overview'],
              ['students', `Students (${selectedClass.roster.length})`],
              ['attendance', `Attendance (${sessions.length})`],
              ['assessments', `Assessments & Grades (${selectedClass.assessments.length})`],
              ['reports', 'Performance Reports'],
              ['resources', 'Resources'],
            ] as const).map(([key, label]) => (
              <li className="nav-item" key={key}>
                <button type="button" className={`nav-link${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>
                  {label}
                </button>
              </li>
            ))}
          </ul>

          {tab === 'overview' && (
            <div className="row row-cards">
              <div className="col-md-4">
                <StatCard label="Enrolled Students" value={selectedClass.student_count} icon={IconUsers} color="blue" />
              </div>
              <div className="col-md-4">
                <StatCard label="Assessments" value={selectedClass.assessments.length} icon={IconBooks} color="azure" />
              </div>
              <div className="col-md-4">
                <StatCard label="Pending Grading" value={selectedClass.pending_grades} icon={IconCalendarEvent} color="orange" />
              </div>
              <div className="col-12">
                <div className="card">
                  <div className="card-header"><h2 className="card-title mb-0">Class Summary</h2></div>
                  <div className="card-body">
                    <div className="datagrid">
                      <div className="datagrid-item"><div className="datagrid-title">Course Code</div><div className="datagrid-content">{selectedClass.course_code}</div></div>
                      <div className="datagrid-item"><div className="datagrid-title">Course Title</div><div className="datagrid-content">{selectedClass.course_title}</div></div>
                      <div className="datagrid-item"><div className="datagrid-title">Section</div><div className="datagrid-content">{selectedClass.section}</div></div>
                      <div className="datagrid-item"><div className="datagrid-title">Semester</div><div className="datagrid-content">{selectedClass.semester_name}</div></div>
                      <div className="datagrid-item"><div className="datagrid-title">Room</div><div className="datagrid-content">{selectedClass.room ?? 'TBA'}</div></div>
                      <div className="datagrid-item"><div className="datagrid-title">Next Assessment</div><div className="datagrid-content">{selectedClass.next_class}</div></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'students' && (
            <DataTable
              rows={selectedClass.roster}
              columns={rosterCols}
              rowKey={(r) => r.id}
              exportFileName={`${selectedClass.course_code}-roster.csv`}
            />
          )}

          {tab === 'attendance' && (
            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h2 className="card-title mb-0">Recorded Attendance Sessions</h2>
                <Link to={path(`/dashboard/teacher/schedule-attendance?offering=${selectedClass.id}`)} className="btn btn-sm btn-primary">
                  Open Attendance Sheet
                </Link>
              </div>
              <table className="table table-vcenter card-table">
                <thead><tr><th>Date</th><th>Topic</th><th>Recorded</th></tr></thead>
                <tbody>
                  {sessions.length ? sessions.map((s) => (
                    <tr key={s.id}>
                      <td className="fw-semibold">{formatDate(s.session_date)}</td>
                      <td>{s.topic ?? 'Regular Session'}</td>
                      <td className="text-secondary">{formatDate(s.created_at)}</td>
                    </tr>
                  )) : <tr><td colSpan={3} className="text-center text-secondary py-4">No attendance sessions recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'assessments' && (
            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h2 className="card-title mb-0">Assessments</h2>
                <Link to={path(`/dashboard/teacher/assessments?offering=${selectedClass.id}`)} className="btn btn-sm btn-primary">
                  Open Gradebook
                </Link>
              </div>
              <table className="table table-vcenter card-table">
                <thead><tr><th>Title</th><th>Type</th><th>Max Score</th><th>Weight</th><th>Due Date</th><th>Status</th></tr></thead>
                <tbody>
                  {selectedClass.assessments.length ? selectedClass.assessments.map((a) => (
                    <tr key={a.id}>
                      <td className="fw-semibold">{a.title}</td>
                      <td className="text-uppercase">{a.type}</td>
                      <td>{a.max_score}</td>
                      <td>{a.weight}%</td>
                      <td>{formatDate(a.due_date)}</td>
                      <td><StatusBadge status={a.published ? 'published' : 'draft'} /></td>
                    </tr>
                  )) : <tr><td colSpan={6} className="text-center text-secondary py-4">No assessments configured for this class.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'reports' && (
            <div className="card">
              <div className="card-header"><h2 className="card-title mb-0">Student Performance Breakdown</h2></div>
              <div className="card-body">
                <SimpleBarChart
                  data={selectedClass.roster.map((s) => ({
                    label: `${s.first_name} ${s.last_name}`,
                    value: s.current_grade_value ?? 0,
                  }))}
                  unit="%"
                />
              </div>
            </div>
          )}

          {tab === 'resources' && (
            <div className="card">
              <div className="card-header"><h2 className="card-title mb-0">Course Teaching Resources</h2></div>
              <div className="card-body">
                <PlaceholderBanner message="Course-level resource attachments are displayed from placeholder data until a teacher-scoped resource upload endpoint is added." />
                <table className="table table-vcenter">
                  <thead><tr><th>Title</th><th>Category</th><th>Format</th><th>Updated</th></tr></thead>
                  <tbody>
                    {classResources.map((r) => (
                      <tr key={r.id}>
                        <td className="fw-semibold">{r.title}</td>
                        <td><span className="badge bg-azure-lt text-azure">{r.category}</span></td>
                        <td>{r.fileFormat}</td>
                        <td>{formatDate(r.updatedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Class Directory View
  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="My Classes"
          subtitle="Classes and course offerings assigned to you for the current academic term"
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        <div className="card mb-3">
          <div className="card-body py-3">
            <div className="row g-2">
              <div className="col-md-5">
                <input
                  type="search"
                  className="form-control"
                  placeholder="Search by course code, title, section, or room..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="col-md-3">
                <select className="form-select" value={semesterFilter} onChange={(e) => setSemesterFilter(e.target.value)}>
                  <option value="">All Semesters</option>
                  {semesters.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="row row-cards">
          {filteredClasses.length ? (
            filteredClasses.map((cls) => (
              <div className="col-md-6 col-lg-4" key={cls.id}>
                <div className="card h-100">
                  <div className="card-body">
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <span className="badge bg-blue-lt text-blue">{cls.course_code}</span>
                      <span className="badge bg-secondary-lt">Section {cls.section}</span>
                    </div>
                    <h3 className="card-title mb-1">{cls.course_title}</h3>
                    <div className="text-secondary small mb-3">
                      {cls.semester_name} · Room {cls.room ?? 'TBA'}
                    </div>
                    <div className="d-flex justify-content-between text-secondary small mb-3">
                      <span><IconUsers size={14} className="me-1" />{cls.student_count} students</span>
                      <span><IconBooks size={14} className="me-1" />{cls.assessments.length} assessments</span>
                    </div>
                    <div className="btn-list">
                      <Link to={path(`/dashboard/teacher/classes/${cls.id}`)} className="btn btn-primary btn-sm">
                        <IconSchool size={15} className="me-1" /> Open Class
                      </Link>
                      <Link to={path(`/dashboard/teacher/schedule-attendance?offering=${cls.id}`)} className="btn btn-outline-secondary btn-sm">
                        Attendance
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="col-12">
              <div className="card">
                <div className="card-body text-center text-secondary py-5">
                  No assigned classes match your filter.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
