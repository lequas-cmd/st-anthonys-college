import { useEffect, useMemo, useState } from 'react'
import { IconAward, IconClipboardCheck, IconDownload, IconPrinter, IconSchool, IconUsers } from '@tabler/icons-react'
import {
  ErrorAlert,
  LoadingState,
  PageHeader,
  PlaceholderBadge,
  PlaceholderBanner,
  SimpleBarChart,
  SimpleLineChart,
  StatCard,
} from '../../admin/components/AdminUI'
import { downloadCsv, formatDate } from '../../admin/services/adminApi'
import { PLACEHOLDER_TERM_COMPARISONS } from '../data/teacherPlaceholders'
import { teacherApi } from '../services/teacherApi'
import type { TeacherAttendanceSession, TeacherClassSummary } from '../types/teacher'

type ReportType = 'class_performance' | 'student' | 'attendance' | 'assessment' | 'teaching'

export default function TeacherReportsPage() {
  const [reportType, setReportType] = useState<ReportType>('class_performance')
  const [classes, setClasses] = useState<TeacherClassSummary[]>([])
  const [selectedClassId, setSelectedClassId] = useState('')
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [sessionsByClass, setSessionsByClass] = useState<Record<number, TeacherAttendanceSession[]>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    teacherApi
      .getDashboard()
      .then(async (dash) => {
        if (!active) return
        setClasses(dash.classes)
        if (dash.classes[0]) setSelectedClassId(String(dash.classes[0].id))
        const sessEntries = await Promise.all(
          dash.classes.map((c) =>
            teacherApi
              .getAttendanceSessions(c.id)
              .then((r) => [c.id, r.sessions] as const)
              .catch(() => [c.id, []] as const),
          ),
        )
        if (!active) return
        const map: Record<number, TeacherAttendanceSession[]> = {}
        for (const [id, list] of sessEntries) map[id] = [...list]
        setSessionsByClass(map)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load reporting data.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const activeClass = useMemo(
    () => classes.find((c) => String(c.id) === selectedClassId) ?? classes[0] ?? null,
    [classes, selectedClassId],
  )

  useEffect(() => {
    if (activeClass?.roster[0] && !activeClass.roster.some((s) => String(s.id) === selectedStudentId)) {
      setSelectedStudentId(String(activeClass.roster[0].id))
    }
  }, [activeClass, selectedStudentId])

  const activeStudent = useMemo(
    () => activeClass?.roster.find((s) => String(s.id) === selectedStudentId) ?? null,
    [activeClass, selectedStudentId],
  )

  const classStats = useMemo(() => {
    if (!activeClass) return { avg: 0, passRate: 0, failRate: 0, attAvg: 0 }
    const graded = activeClass.roster.filter((s) => s.current_grade_value != null && s.current_grade_value > 0)
    const avg = graded.length ? Math.round(graded.reduce((a, s) => a + (s.current_grade_value ?? 0), 0) / graded.length) : 0
    const passed = graded.filter((s) => (s.current_grade_value ?? 0) >= 50).length
    const passRate = graded.length ? Math.round((passed / graded.length) * 100) : 0
    const attAvg = activeClass.roster.length
      ? Math.round(activeClass.roster.reduce((a, s) => a + s.attendance_pct, 0) / activeClass.roster.length)
      : 0
    return { avg, passRate, failRate: graded.length ? 100 - passRate : 0, attAvg }
  }, [activeClass])

  const handleExport = () => {
    if (!activeClass) return
    if (reportType === 'class_performance') {
      downloadCsv(
        `${activeClass.course_code}-performance-report.csv`,
        ['Student ID', 'Name', 'Program', 'Attendance %', 'Current Grade'],
        activeClass.roster.map((s) => [s.student_number, `${s.first_name} ${s.last_name}`, s.program, s.attendance_pct, s.current_grade]),
      )
    } else if (reportType === 'student' && activeStudent) {
      downloadCsv(
        `${activeStudent.student_number}-${activeClass.course_code}-report.csv`,
        ['Assessment', 'Max Score', 'Score'],
        activeClass.assessments.map((a) => [a.title, a.max_score, activeStudent.grades[a.id]?.value ?? 'Missing']),
      )
    } else if (reportType === 'attendance') {
      downloadCsv(
        `${activeClass.course_code}-attendance-report.csv`,
        ['Student ID', 'Name', 'Attendance %', 'Chronic Flag (<75%)'],
        activeClass.roster.map((s) => [s.student_number, `${s.first_name} ${s.last_name}`, `${s.attendance_pct}%`, s.attendance_pct < 75 ? 'Yes' : 'No']),
      )
    } else if (reportType === 'assessment') {
      downloadCsv(
        `${activeClass.course_code}-assessment-report.csv`,
        ['Assessment', 'Type', 'Max Score', 'Weight %', 'Due Date'],
        activeClass.assessments.map((a) => [a.title, a.type, a.max_score, a.weight, formatDate(a.due_date)]),
      )
    } else {
      downloadCsv(
        'teacher-workload-report.csv',
        ['Course Code', 'Course Title', 'Section', 'Students', 'Sessions Recorded', 'Pending Grades'],
        classes.map((c) => [c.course_code, c.course_title, c.section, c.student_count, (sessionsByClass[c.id] ?? []).length, c.pending_grades]),
      )
    }
  }

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Academic Reporting Center"
          subtitle="Generate, filter, preview, and export reports for your assigned classes and students"
          actions={
            <div className="btn-list no-print">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => window.print()}>
                <IconPrinter size={15} className="me-1" /> Print / PDF
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleExport} disabled={!activeClass}>
                <IconDownload size={15} className="me-1" /> Export CSV / Excel
              </button>
            </div>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        {/* Report Selector Bar */}
        <div className="card mb-3 no-print">
          <div className="card-body py-3">
            <div className="row g-2 align-items-end">
              <div className="col-md-4">
                <label className="form-label">Report Type</label>
                <select className="form-select" value={reportType} onChange={(e) => setReportType(e.target.value as ReportType)}>
                  <option value="class_performance">A. Class Performance Report</option>
                  <option value="student">B. Individual Student Report</option>
                  <option value="attendance">C. Attendance &amp; Chronic Absenteeism</option>
                  <option value="assessment">D. Assessment Completion &amp; Distribution</option>
                  <option value="teaching">E. Teaching &amp; Workload Summary</option>
                </select>
              </div>
              {reportType !== 'teaching' && (
                <div className="col-md-4">
                  <label className="form-label">Assigned Class</label>
                  <select className="form-select" value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.course_code} · {c.course_title} (Sec {c.section})</option>
                    ))}
                  </select>
                </div>
              )}
              {reportType === 'student' && activeClass && (
                <div className="col-md-4">
                  <label className="form-label">Student</label>
                  <select className="form-select" value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)}>
                    {activeClass.roster.map((s) => (
                      <option key={s.id} value={s.id}>{s.student_number} · {s.first_name} {s.last_name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : !activeClass ? (
          <div className="card"><div className="card-body text-secondary">No assigned classes available for reporting.</div></div>
        ) : (
          <>
            {reportType === 'class_performance' && (
              <div className="row row-cards">
                <div className="col-sm-6 col-lg-3"><StatCard label="Class Average" value={`${classStats.avg}%`} icon={IconAward} color="blue" /></div>
                <div className="col-sm-6 col-lg-3"><StatCard label="Pass Rate" value={`${classStats.passRate}%`} icon={IconSchool} color="green" /></div>
                <div className="col-sm-6 col-lg-3"><StatCard label="Fail Rate" value={`${classStats.failRate}%`} icon={IconAward} color="red" /></div>
                <div className="col-sm-6 col-lg-3"><StatCard label="Mean Attendance" value={`${classStats.attAvg}%`} icon={IconClipboardCheck} color="azure" /></div>

                <div className="col-lg-6">
                  <div className="card h-100">
                    <div className="card-header"><h2 className="card-title mb-0">Student Performance</h2></div>
                    <div className="card-body">
                      <SimpleBarChart data={activeClass.roster.map((s) => ({ label: `${s.first_name} ${s.last_name}`, value: s.current_grade_value ?? 0 }))} unit="%" />
                    </div>
                  </div>
                </div>
                <div className="col-lg-6">
                  <div className="card h-100">
                    <div className="card-header d-flex justify-content-between align-items-center">
                      <h2 className="card-title mb-0">Multi-Term Trend</h2>
                      <PlaceholderBadge />
                    </div>
                    <div className="card-body">
                      <PlaceholderBanner message="Historical multi-term comparison uses sample data until archived term snapshots are enabled." />
                      <SimpleLineChart data={PLACEHOLDER_TERM_COMPARISONS.map((t) => ({ label: t.term, value: t.avgGrade }))} unit="%" color="#2fb344" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {reportType === 'student' && activeStudent && (
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title mb-0">{activeStudent.first_name} {activeStudent.last_name} ({activeStudent.student_number})</h2>
                </div>
                <div className="card-body">
                  <div className="datagrid mb-3">
                    <div className="datagrid-item"><div className="datagrid-title">Course</div><div className="datagrid-content">{activeClass.course_code} · {activeClass.course_title}</div></div>
                    <div className="datagrid-item"><div className="datagrid-title">Attendance</div><div className="datagrid-content">{activeStudent.attendance_pct}%</div></div>
                    <div className="datagrid-item"><div className="datagrid-title">Current Grade</div><div className="datagrid-content">{activeStudent.current_grade}</div></div>
                  </div>
                  <table className="table table-vcenter">
                    <thead><tr><th>Assessment</th><th>Score</th><th>Max</th></tr></thead>
                    <tbody>
                      {activeClass.assessments.map((a) => (
                        <tr key={a.id}>
                          <td className="fw-medium">{a.title}</td>
                          <td>{activeStudent.grades[a.id]?.value ?? 'Missing'}</td>
                          <td>{a.max_score}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {reportType === 'attendance' && (
              <div className="card">
                <div className="card-header"><h2 className="card-title mb-0">Class Attendance Register Summary</h2></div>
                <table className="table table-vcenter card-table">
                  <thead><tr><th>Student</th><th>Program</th><th>Attendance %</th><th>Status</th></tr></thead>
                  <tbody>
                    {activeClass.roster.map((s) => (
                      <tr key={s.id}>
                        <td>{s.first_name} {s.last_name} ({s.student_number})</td>
                        <td>{s.program}</td>
                        <td>{s.attendance_pct}%</td>
                        <td>
                          <span className={`badge ${s.attendance_pct < 75 ? 'bg-red-lt text-red' : 'bg-green-lt text-green'}`}>
                            {s.attendance_pct < 75 ? 'Chronic Absence Risk' : 'Satisfactory'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {reportType === 'assessment' && (
              <div className="card">
                <div className="card-header"><h2 className="card-title mb-0">Assessment Completion &amp; Averages</h2></div>
                <table className="table table-vcenter card-table">
                  <thead><tr><th>Assessment</th><th>Type</th><th>Weight</th><th>Graded / Roster</th></tr></thead>
                  <tbody>
                    {activeClass.assessments.map((a) => {
                      const gradedCount = activeClass.roster.filter((s) => s.grades[a.id]?.value != null).length
                      return (
                        <tr key={a.id}>
                          <td className="fw-semibold">{a.title}</td>
                          <td className="text-uppercase">{a.type}</td>
                          <td>{a.weight}%</td>
                          <td>{gradedCount} / {activeClass.roster.length}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {reportType === 'teaching' && (
              <div className="card">
                <div className="card-header"><h2 className="card-title mb-0">Teaching Workload &amp; Submission Completion</h2></div>
                <table className="table table-vcenter card-table">
                  <thead><tr><th>Course</th><th>Section</th><th>Students</th><th>Sessions Recorded</th><th>Pending Grades</th></tr></thead>
                  <tbody>
                    {classes.map((c) => (
                      <tr key={c.id}>
                        <td className="fw-semibold">{c.course_code} · {c.course_title}</td>
                        <td>{c.section}</td>
                        <td><IconUsers size={14} className="me-1" />{c.student_count}</td>
                        <td>{(sessionsByClass[c.id] ?? []).length}</td>
                        <td>{c.pending_grades}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
