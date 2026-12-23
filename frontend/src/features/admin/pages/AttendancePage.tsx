import { useCallback, useEffect, useState } from 'react'
import { IconAlertTriangle, IconCheck, IconClipboardCheck, IconEdit, IconHistory, IconPlus } from '@tabler/icons-react'
import {
  DataTable,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  SimpleBarChart,
  StatCard,
  StatusBadge,
  SuccessAlert,
  type DataColumn,
} from '../components/AdminUI'
import { adminApi, formatDate, formatDateTime } from '../services/adminApi'
import type { LookupsResponse } from '../types/admin'

export default function AttendancePage() {
  const [tab, setTab] = useState<'sessions' | 'flags' | 'analytics' | 'audit'>('sessions')
  const [sessions, setSessions] = useState<any[]>([])
  const [report, setReport] = useState<any[]>([])
  const [lowFlags, setLowFlags] = useState<{ threshold: number; flags: any[] }>({ threshold: 75, flags: [] })
  const [courseSummary, setCourseSummary] = useState<any[]>([])
  const [auditLogs, setAuditLogs] = useState<any[]>([])
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // New session modal
  const [newSessionOpen, setNewSessionOpen] = useState(false)
  const [sessionOfferingId, setSessionOfferingId] = useState('')
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10))
  const [sessionTopic, setSessionTopic] = useState('')

  // Session records / correction modal
  const [recordsOpen, setRecordsOpen] = useState(false)
  const [activeSession, setActiveSession] = useState<any | null>(null)
  const [sessionRecords, setSessionRecords] = useState<Array<{ student_id: number; student_number: string; first_name: string; last_name: string; status: string; note: string }>>([])
  const [savingRecords, setSavingRecords] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [sessRes, repRes, flagRes, courseRes, auditRes, lkpRes] = await Promise.all([
        adminApi.get<{ sessions: any[] }>('/attendance/sessions'),
        adminApi.get<{ report: any[] }>('/attendance/report'),
        adminApi.get<{ threshold: number; flags: any[] }>('/attendance/low-flags'),
        adminApi.get<{ attendance: any[] }>('/reports/attendance'),
        adminApi.get<{ auditLogs: any[] }>('/audit-logs?limit=50').catch(() => ({ auditLogs: [] })),
        adminApi.getLookups(),
      ])
      setSessions(sessRes.sessions)
      setReport(repRes.report)
      setLowFlags(flagRes)
      setCourseSummary(courseRes.attendance)
      setAuditLogs((auditRes.auditLogs ?? []).filter((l: any) => l.action === 'attendance_recorded'))
      setLookups(lkpRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sessionOfferingId) return
    try {
      await adminApi.post('/attendance/sessions', {
        offering_id: Number(sessionOfferingId),
        session_date: sessionDate,
        topic: sessionTopic.trim() || null,
      })
      setNewSessionOpen(false)
      setSessionTopic('')
      setSuccess('Attendance session created.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create session.')
    }
  }

  const openSessionRecords = async (sess: any) => {
    setRecordsOpen(true)
    setActiveSession(sess)
    try {
      const res = await adminApi.get<{ records: any[]; roster: any[] }>(`/attendance/sessions/${sess.id}/records`)
      const merged = (res.roster ?? []).map((stu: any) => {
        const existing = (res.records ?? []).find((r: any) => r.student_id === stu.student_id)
        return {
          student_id: stu.student_id,
          student_number: stu.student_number,
          first_name: stu.first_name,
          last_name: stu.last_name,
          status: existing?.status ?? 'present',
          note: existing?.note ?? '',
        }
      })
      setSessionRecords(merged)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session roster.')
      setRecordsOpen(false)
    }
  }

  const handleSaveRecords = async () => {
    if (!activeSession) return
    setSavingRecords(true)
    try {
      await adminApi.put(`/attendance/sessions/${activeSession.id}/records`, {
        records: sessionRecords.map((r) => ({ student_id: r.student_id, status: r.status, note: r.note })),
      })
      setRecordsOpen(false)
      setSuccess(`Attendance records saved & audited for session #${activeSession.id}.`)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance records.')
    } finally {
      setSavingRecords(false)
    }
  }

  const avgAttendance = courseSummary.length
    ? Math.round(courseSummary.reduce((sum, c) => sum + Number(c.attendanceRate || 0), 0) / courseSummary.length)
    : null

  const sessionCols: DataColumn<any>[] = [
    { key: 'date', label: 'Session Date', sortValue: (r) => r.session_date, exportValue: (r) => formatDate(r.session_date), render: (r) => formatDate(r.session_date) },
    { key: 'course', label: 'Course Offering', sortValue: (r) => r.course_code, exportValue: (r) => `${r.course_code} ${r.course_title}`, render: (r) => <span className="fw-semibold">{r.course_code} · {r.course_title} (Sec {r.section})</span> },
    { key: 'topic', label: 'Topic', render: (r) => r.topic ?? '—' },
    {
      key: 'actions',
      label: 'Mark / Correct',
      render: (r) => (
        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => openSessionRecords(r)}>
          <IconEdit size={14} className="me-1" /> Attendance Sheet
        </button>
      ),
    },
  ]

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Attendance Management"
          subtitle="Institutional attendance overview, session records, chronic absenteeism monitoring, and correction audit history"
          actions={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setNewSessionOpen(true)}>
              <IconPlus size={16} className="me-1" /> New Attendance Session
            </button>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Attendance Sessions" value={sessions.length} icon={IconClipboardCheck} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Average Course Attendance" value={avgAttendance != null ? `${avgAttendance}%` : '—'} icon={IconCheck} color="green" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label={`Low Attendance Flags (<${lowFlags.threshold}%)`} value={lowFlags.flags.length} icon={IconAlertTriangle} color="red" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Tracked Student-Course Pairs" value={report.length} icon={IconHistory} color="azure" />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'sessions' ? ' active' : ''}`} onClick={() => setTab('sessions')}>
              Sessions &amp; Corrections
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'flags' ? ' active' : ''}`} onClick={() => setTab('flags')}>
              Chronic Absenteeism ({lowFlags.flags.length})
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'analytics' ? ' active' : ''}`} onClick={() => setTab('analytics')}>
              Course Attendance Analytics
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'audit' ? ' active' : ''}`} onClick={() => setTab('audit')}>
              Correction Audit History
            </button>
          </li>
        </ul>

        {loading ? (
          <LoadingState />
        ) : tab === 'sessions' ? (
          <DataTable rows={sessions} columns={sessionCols} rowKey={(r) => r.id} exportFileName="attendance-sessions.csv" />
        ) : tab === 'flags' ? (
          <div className="card">
            <div className="card-header">
              <h2 className="card-title mb-0">Students Below {lowFlags.threshold}% Attendance Threshold</h2>
            </div>
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Course</th>
                    <th>Attendance Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {lowFlags.flags.length ? (
                    lowFlags.flags.map((f, i) => (
                      <tr key={`${f.studentId}-${f.offeringId}-${i}`}>
                        <td>
                          <div className="fw-semibold">{f.name}</div>
                          <div className="text-secondary small">{f.studentNumber}</div>
                        </td>
                        <td>{f.courseCode} · {f.courseTitle}</td>
                        <td>
                          <span className="badge bg-red-lt text-red">{f.attendanceRate}%</span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="text-center text-secondary py-4">No chronic absenteeism flags detected.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'analytics' ? (
          <div className="row row-cards">
            <div className="col-lg-6">
              <div className="card h-100">
                <div className="card-header">
                  <h2 className="card-title mb-0">Attendance Rate by Course</h2>
                </div>
                <div className="card-body">
                  <SimpleBarChart
                    data={courseSummary.map((c) => ({ label: `${c.courseCode} · ${c.courseTitle}`, value: c.attendanceRate }))}
                    unit="%"
                    color="#2fb344"
                  />
                </div>
              </div>
            </div>
            <div className="col-lg-6">
              <div className="card h-100">
                <div className="card-header">
                  <h2 className="card-title mb-0">Student Attendance Summary</h2>
                </div>
                <div className="table-responsive">
                  <table className="table table-sm table-vcenter card-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Course</th>
                        <th>Absent</th>
                        <th>Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.slice(0, 12).map((r, i) => (
                        <tr key={`${r.studentId}-${r.offeringId}-${i}`}>
                          <td>{r.name}</td>
                          <td>{r.courseCode}</td>
                          <td>{r.absent}</td>
                          <td><StatusBadge status={r.attendanceRate < 75 ? 'absent' : 'present'} /> {r.attendanceRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Session</th>
                    <th>Actor</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.length ? (
                    auditLogs.map((l) => (
                      <tr key={l.audit_id}>
                        <td className="fw-medium">{l.action}</td>
                        <td>#{l.entity_id ?? '—'}</td>
                        <td>{l.actor_username ?? 'Admin'}</td>
                        <td className="text-secondary">{formatDateTime(l.created_at)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="text-center text-secondary py-4">No attendance correction audit logs found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Create Session Modal */}
        <Modal
          open={newSessionOpen}
          title="Create Attendance Session"
          onClose={() => setNewSessionOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setNewSessionOpen(false)}>Cancel</button>
              <button type="submit" form="att-sess-form" className="btn btn-primary">Create Session</button>
            </>
          }
        >
          <form id="att-sess-form" onSubmit={handleCreateSession} className="row g-3">
            <div className="col-12">
              <label className="form-label required">Course Offering</label>
              <select className="form-select" required value={sessionOfferingId} onChange={(e) => setSessionOfferingId(e.target.value)}>
                <option value="">Select offering...</option>
                {lookups?.offerings.map((o) => (
                  <option key={o.id} value={o.id}>{o.course_code} · {o.course_title} (Sec {o.section})</option>
                ))}
              </select>
            </div>
            <div className="col-md-5">
              <label className="form-label required">Session Date</label>
              <input type="date" className="form-control" required value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} />
            </div>
            <div className="col-md-7">
              <label className="form-label">Topic / Lecture Note</label>
              <input className="form-control" value={sessionTopic} onChange={(e) => setSessionTopic(e.target.value)} />
            </div>
          </form>
        </Modal>

        {/* Attendance Sheet / Correction Modal */}
        <Modal
          open={recordsOpen}
          title={activeSession ? `Attendance Sheet · ${activeSession.course_code} (${formatDate(activeSession.session_date)})` : 'Attendance Sheet'}
          onClose={() => setRecordsOpen(false)}
          size="lg"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setRecordsOpen(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={handleSaveRecords} disabled={savingRecords}>
                {savingRecords ? 'Saving...' : 'Save & Log Corrections'}
              </button>
            </>
          }
        >
          <table className="table table-sm table-vcenter">
            <thead>
              <tr>
                <th>Student</th>
                <th>Status</th>
                <th>Note / Reason</th>
              </tr>
            </thead>
            <tbody>
              {sessionRecords.length ? (
                sessionRecords.map((rec, idx) => (
                  <tr key={rec.student_id}>
                    <td>
                      <div className="fw-medium">{rec.first_name} {rec.last_name}</div>
                      <div className="text-secondary small">{rec.student_number}</div>
                    </td>
                    <td>
                      <select
                        className="form-select form-select-sm"
                        value={rec.status}
                        onChange={(e) => {
                          const next = [...sessionRecords]
                          next[idx] = { ...rec, status: e.target.value }
                          setSessionRecords(next)
                        }}
                      >
                        <option value="present">Present</option>
                        <option value="late">Late</option>
                        <option value="excused">Excused</option>
                        <option value="absent">Absent</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="form-control form-control-sm"
                        value={rec.note}
                        onChange={(e) => {
                          const next = [...sessionRecords]
                          next[idx] = { ...rec, note: e.target.value }
                          setSessionRecords(next)
                        }}
                      />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="text-center text-secondary py-3">No enrolled students found for this offering.</td>
                </tr>
              )}
            </tbody>
          </table>
        </Modal>
      </div>
    </div>
  )
}
