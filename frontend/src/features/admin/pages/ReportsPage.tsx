import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconChartBar, IconDownload, IconPrinter, IconSchool, IconTrendingUp, IconUsers } from '@tabler/icons-react'
import {
  ErrorAlert,
  LoadingState,
  PageHeader,
  PlaceholderBadge,
  PlaceholderBanner,
  SimpleBarChart,
  SimpleLineChart,
  StatCard,
  SuccessAlert,
} from '../components/AdminUI'
import { PLACEHOLDER_ENROLLMENT_TRENDS, PLACEHOLDER_RETENTION_COHORTS } from '../data/placeholders'
import { adminApi, downloadCsv } from '../services/adminApi'
import type { LookupsResponse } from '../types/admin'

export default function ReportsPage() {
  const [tab, setTab] = useState<'enrollment' | 'attendance' | 'performance' | 'retention' | 'workload' | 'historical'>('enrollment')
  const [enrollment, setEnrollment] = useState<Array<{ program: string; students: number }>>([])
  const [attendance, setAttendance] = useState<Array<{ courseCode: string; courseTitle: string; totalSessions: number; attendanceRate: number }>>([])
  const [results, setResults] = useState<Array<{ courseCode: string; courseTitle: string; grades: number; avgScore: number | null }>>([])
  const [assignments, setAssignments] = useState<any[]>([])
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [programFilter, setProgramFilter] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [enr, att, res, assign, lkp] = await Promise.all([
        adminApi.get<{ enrollment: any[] }>('/reports/enrollment'),
        adminApi.get<{ attendance: any[] }>('/reports/attendance'),
        adminApi.get<{ results: any[] }>('/reports/results'),
        adminApi.get<{ assignments: any[] }>('/teaching-assignments').catch(() => ({ assignments: [] })),
        adminApi.getLookups(),
      ])
      setEnrollment(enr.enrollment)
      setAttendance(att.attendance)
      setResults(res.results)
      setAssignments(assign.assignments ?? [])
      setLookups(lkp)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load institutional reports.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredEnrollment = useMemo(() => {
    if (!programFilter) return enrollment
    return enrollment.filter((e) => e.program === programFilter)
  }, [enrollment, programFilter])

  const workloadSummary = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of assignments) {
      const name = a.teacher_name || `${a.first_name ?? ''} ${a.last_name ?? ''}`.trim() || `Teacher #${a.teacher_id}`
      map.set(name, (map.get(name) ?? 0) + 1)
    }
    return Array.from(map.entries()).map(([teacher, courses]) => ({ teacher, courses }))
  }, [assignments])

  const handleExportCsv = async () => {
    let headers: string[] = []
    let rows: Array<Array<string | number | null | undefined>> = []
    let file = `st-anthonys-${tab}-report.csv`

    if (tab === 'enrollment') {
      headers = ['Program', 'Enrolled Students']
      rows = filteredEnrollment.map((e) => [e.program, e.students])
    } else if (tab === 'attendance') {
      headers = ['Course Code', 'Course Title', 'Sessions', 'Attendance Rate (%)']
      rows = attendance.map((a) => [a.courseCode, a.courseTitle, a.totalSessions, a.attendanceRate])
    } else if (tab === 'performance') {
      headers = ['Course Code', 'Course Title', 'Graded Entries', 'Average Score']
      rows = results.map((r) => [r.courseCode, r.courseTitle, r.grades, r.avgScore ?? ''])
    } else if (tab === 'workload') {
      headers = ['Instructor', 'Assigned Offerings']
      rows = workloadSummary.map((w) => [w.teacher, w.courses])
    } else if (tab === 'retention') {
      headers = ['Cohort', 'Intake', 'Retained %', 'Graduated %', 'Dropout %']
      rows = PLACEHOLDER_RETENTION_COHORTS.map((c) => [c.cohort, c.intakeCount, c.retainedPct, c.graduatedPct, c.dropoutPct])
    } else {
      headers = ['Period', 'Enrollment', 'Pass Rate %', 'Attendance Rate %']
      rows = PLACEHOLDER_ENROLLMENT_TRENDS.map((t) => [t.period, t.enrollment, t.passRate, t.attendanceRate])
    }

    downloadCsv(file, headers, rows)
    try {
      await adminApi.post('/reports/export', {
        module_code: 'reports',
        entity_name: tab,
        file_type: 'csv',
        file_name: file,
        row_count: rows.length,
      })
      setSuccess(`Exported ${rows.length} rows to ${file} and logged export.`)
    } catch {
      setSuccess(`Exported ${rows.length} rows to ${file}.`)
    }
  }

  const totalEnrolled = enrollment.reduce((sum, e) => sum + Number(e.students || 0), 0)
  const avgAttendance = attendance.length
    ? Math.round(attendance.reduce((sum, a) => sum + Number(a.attendanceRate || 0), 0) / attendance.length)
    : null
  const avgScore = results.length
    ? (results.reduce((sum, r) => sum + Number(r.avgScore || 0), 0) / results.length).toFixed(1)
    : null

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Reports & Institutional Analytics"
          subtitle="Enrollment, attendance, academic performance, retention, department comparisons, and staff workload exports"
          actions={
            <div className="btn-list no-print">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => window.print()}>
                <IconPrinter size={16} className="me-1" /> Print / PDF
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleExportCsv}>
                <IconDownload size={16} className="me-1" /> Export Excel / CSV
              </button>
            </div>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Total Program Enrollment" value={totalEnrolled} icon={IconSchool} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Mean Course Attendance" value={avgAttendance != null ? `${avgAttendance}%` : '—'} icon={IconChartBar} color="green" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Mean Assessment Score" value={avgScore ?? '—'} icon={IconTrendingUp} color="purple" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Teaching Assignments" value={assignments.length} icon={IconUsers} color="azure" />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3 no-print">
          {([
            ['enrollment', 'Enrollment & Programs'],
            ['attendance', 'Attendance Report'],
            ['performance', 'Academic Performance'],
            ['workload', 'Staff Workload'],
            ['retention', 'Retention & Graduation'],
            ['historical', 'Historical Period Comparison'],
          ] as const).map(([key, label]) => (
            <li className="nav-item" key={key}>
              <button type="button" className={`nav-link${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>
                {label}
              </button>
            </li>
          ))}
        </ul>

        {loading ? (
          <LoadingState />
        ) : tab === 'enrollment' ? (
          <div className="row row-cards">
            <div className="col-12 mb-2 no-print">
              <div className="row g-2">
                <div className="col-md-4">
                  <select className="form-select form-select-sm" value={programFilter} onChange={(e) => setProgramFilter(e.target.value)}>
                    <option value="">All Programs</option>
                    {lookups?.programs.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="col-lg-6">
              <div className="card h-100">
                <div className="card-header"><h2 className="card-title mb-0">Program Enrollment Comparison</h2></div>
                <div className="card-body">
                  <SimpleBarChart data={filteredEnrollment.map((e) => ({ label: e.program, value: Number(e.students) }))} unit=" students" />
                </div>
              </div>
            </div>
            <div className="col-lg-6">
              <div className="card h-100">
                <div className="card-header"><h2 className="card-title mb-0">Program Breakdown Table</h2></div>
                <table className="table table-vcenter card-table">
                  <thead><tr><th>Program</th><th>Students</th></tr></thead>
                  <tbody>
                    {filteredEnrollment.map((e) => (
                      <tr key={e.program}><td className="fw-medium">{e.program}</td><td>{e.students}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : tab === 'attendance' ? (
          <div className="card">
            <div className="card-header"><h2 className="card-title mb-0">Course Attendance Report</h2></div>
            <table className="table table-vcenter card-table">
              <thead><tr><th>Course</th><th>Total Records</th><th>Attendance Rate</th></tr></thead>
              <tbody>
                {attendance.length ? attendance.map((a) => (
                  <tr key={a.courseCode}>
                    <td className="fw-medium">{a.courseCode} · {a.courseTitle}</td>
                    <td>{a.totalSessions}</td>
                    <td><span className={`badge ${a.attendanceRate < 75 ? 'bg-red-lt text-red' : 'bg-green-lt text-green'}`}>{a.attendanceRate}%</span></td>
                  </tr>
                )) : <tr><td colSpan={3} className="text-center text-secondary py-4">No attendance data recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : tab === 'performance' ? (
          <div className="card">
            <div className="card-header"><h2 className="card-title mb-0">Course Academic Performance Summary</h2></div>
            <table className="table table-vcenter card-table">
              <thead><tr><th>Course</th><th>Graded Entries</th><th>Mean Score</th></tr></thead>
              <tbody>
                {results.length ? results.map((r) => (
                  <tr key={r.courseCode}>
                    <td className="fw-medium">{r.courseCode} · {r.courseTitle}</td>
                    <td>{r.grades}</td>
                    <td>{r.avgScore ?? '—'}</td>
                  </tr>
                )) : <tr><td colSpan={3} className="text-center text-secondary py-4">No graded assessment data available yet.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : tab === 'workload' ? (
          <div className="card">
            <div className="card-header"><h2 className="card-title mb-0">Instructor Teaching Workload</h2></div>
            <div className="card-body">
              <SimpleBarChart data={workloadSummary.map((w) => ({ label: w.teacher, value: w.courses }))} unit=" offerings" color="#2fb344" />
            </div>
          </div>
        ) : tab === 'retention' ? (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h2 className="card-title mb-0">Retention, Dropout &amp; Graduation Cohorts</h2>
              <PlaceholderBadge />
            </div>
            <div className="card-body">
              <PlaceholderBanner message="Cohort longitudinal retention and dropout tracking does not yet have a dedicated backend reporting endpoint. Sample cohort figures are displayed below." />
              <table className="table table-vcenter">
                <thead><tr><th>Cohort</th><th>Intake Size</th><th>Retained</th><th>Graduated</th><th>Dropout</th></tr></thead>
                <tbody>
                  {PLACEHOLDER_RETENTION_COHORTS.map((c) => (
                    <tr key={c.cohort}>
                      <td className="fw-semibold">{c.cohort}</td>
                      <td>{c.intakeCount}</td>
                      <td>{c.retainedPct}%</td>
                      <td>{c.graduatedPct}%</td>
                      <td>{c.dropoutPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h2 className="card-title mb-0">Historical Academic Period Comparisons</h2>
              <PlaceholderBadge />
            </div>
            <div className="card-body">
              <PlaceholderBanner message="Multi-semester historical snapshot comparisons are shown with sample data until term-archive snapshots are implemented on the backend." />
              <div className="row g-3">
                <div className="col-md-6">
                  <h4 className="mb-2">Enrollment Growth</h4>
                  <SimpleLineChart data={PLACEHOLDER_ENROLLMENT_TRENDS.map((t) => ({ label: t.period, value: t.enrollment }))} color="#206bc4" />
                </div>
                <div className="col-md-6">
                  <h4 className="mb-2">Attendance Rate Trend</h4>
                  <SimpleLineChart data={PLACEHOLDER_ENROLLMENT_TRENDS.map((t) => ({ label: t.period, value: t.attendanceRate }))} unit="%" color="#2fb344" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
