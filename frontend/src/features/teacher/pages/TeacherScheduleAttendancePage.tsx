import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  IconCalendarEvent,
  IconCheck,
  IconClipboardCheck,
  IconDownload,
  IconPrinter,
  IconSearch,
} from '@tabler/icons-react'
import {
  ConfirmDialog,
  ErrorAlert,
  LoadingState,
  PageHeader,
  SimpleBarChart,
  StatusBadge,
  SuccessAlert,
} from '../../admin/components/AdminUI'
import { downloadCsv, formatDate } from '../../admin/services/adminApi'
import { apiRequest } from '../../../services/api'
import { matchesWeekday } from '../../../utils/weekday'
import { teacherApi } from '../services/teacherApi'
import type { TeacherAttendanceSession, TeacherClassSummary, TeacherTimetableEntry } from '../types/teacher'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'

export default function TeacherScheduleAttendancePage() {
  const [searchParams] = useSearchParams()
  const initialOffering = searchParams.get('offering')

  const [tab, setTab] = useState<'schedule' | 'record' | 'history'>(initialOffering ? 'record' : 'schedule')
  const [calView, setCalView] = useState<'day' | 'week' | 'month' | 'year'>('week')
  const [selectedDay, setSelectedDay] = useState('Mon')

  const [classes, setClasses] = useState<TeacherClassSummary[]>([])
  const [timetable, setTimetable] = useState<TeacherTimetableEntry[]>([])
  const [sessionsByClass, setSessionsByClass] = useState<Record<number, TeacherAttendanceSession[]>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Attendance Recording state
  const [selectedClassId, setSelectedClassId] = useState<string>(initialOffering ?? '')
  const [sessionDate, setSessionDate] = useState<string>(new Date().toISOString().slice(0, 10))
  const [sessionTopic, setSessionTopic] = useState<string>('')
  const [rosterSearch, setRosterSearch] = useState('')
  const [attendanceMap, setAttendanceMap] = useState<Record<number, AttendanceStatus>>({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  // History filter
  const [historyClassFilter, setHistoryClassFilter] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [dash, tt] = await Promise.all([teacherApi.getDashboard(), teacherApi.getTimetable()])
      setClasses(dash.classes)
      setTimetable(tt.entries ?? [])

      if (!selectedClassId && dash.classes.length > 0) {
        setSelectedClassId(String(dash.classes[0].id))
      }

      const sessEntries = await Promise.all(
        dash.classes.map((c) =>
          teacherApi
            .getAttendanceSessions(c.id)
            .then((r) => [c.id, r.sessions] as const)
            .catch(() => [c.id, []] as const),
        ),
      )
      const map: Record<number, TeacherAttendanceSession[]> = {}
      for (const [id, list] of sessEntries) map[id] = [...list]
      setSessionsByClass(map)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load schedule and attendance data.')
    } finally {
      setLoading(false)
    }
  }, [selectedClassId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const activeClass = useMemo(
    () => classes.find((c) => String(c.id) === selectedClassId) ?? null,
    [classes, selectedClassId],
  )

  // Initialize roster attendance map & load existing session if one already exists for (class, date)
  useEffect(() => {
    if (!activeClass) return
    const existingSess = (sessionsByClass[activeClass.id] ?? []).find(
      (s) => String(s.session_date).slice(0, 10) === sessionDate,
    )
    const defaults: Record<number, AttendanceStatus> = {}
    for (const stu of activeClass.roster) defaults[stu.id] = 'present'

    if (existingSess) {
      setSessionTopic(existingSess.topic ?? '')
      apiRequest<{ records: Array<{ student_id: number; status: AttendanceStatus }> }>(
        `/dashboard/admin/attendance/sessions/${existingSess.id}/records`,
      )
        .then((res) => {
          const next = { ...defaults }
          for (const rec of res.records ?? []) {
            next[rec.student_id] = rec.status
          }
          setAttendanceMap(next)
        })
        .catch(() => {
          setAttendanceMap(defaults)
        })
    } else {
      setSessionTopic('')
      setAttendanceMap(defaults)
    }
  }, [activeClass, sessionDate, sessionsByClass])

  const openAttendanceForOffering = (offeringId: number) => {
    setSelectedClassId(String(offeringId))
    setTab('record')
  }

  const filteredRoster = useMemo(() => {
    if (!activeClass) return []
    const q = rosterSearch.trim().toLowerCase()
    if (!q) return activeClass.roster
    return activeClass.roster.filter(
      (s) =>
        s.student_number.toLowerCase().includes(q) ||
        `${s.first_name} ${s.last_name}`.toLowerCase().includes(q),
    )
  }, [activeClass, rosterSearch])

  const summaryCounts = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0 }
    if (!activeClass) return counts
    for (const stu of activeClass.roster) {
      const st = attendanceMap[stu.id] ?? 'present'
      counts[st]++
    }
    return counts
  }, [activeClass, attendanceMap])

  const handleSelectAllPresent = () => {
    if (!activeClass) return
    const next: Record<number, AttendanceStatus> = {}
    for (const stu of activeClass.roster) next[stu.id] = 'present'
    setAttendanceMap(next)
  }

  const handleSaveAttendance = async () => {
    if (!activeClass) return
    setSaving(true)
    setError('')
    try {
      // Prevent duplicate session for same offering & date
      let existing = (sessionsByClass[activeClass.id] ?? []).find(
        (s) => String(s.session_date).slice(0, 10) === sessionDate,
      )
      let sessionId = existing?.id
      if (!sessionId) {
        const created = await teacherApi.createAttendanceSession(activeClass.id, {
          session_date: sessionDate,
          topic: sessionTopic.trim() || null,
        })
        sessionId = created.sessionId
      } else if (sessionTopic.trim() !== (existing?.topic ?? '')) {
        await teacherApi.updateAttendanceSession(sessionId, { topic: sessionTopic.trim() || null })
      }

      const records = activeClass.roster.map((stu) => ({
        student_id: stu.id,
        status: attendanceMap[stu.id] ?? 'present',
      }))
      await teacherApi.saveAttendanceRecords(sessionId, records)

      setConfirmOpen(false)
      setSuccess(`Attendance saved for ${activeClass.course_code} (${formatDate(sessionDate)}).`)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save attendance.')
    } finally {
      setSaving(false)
    }
  }

  const allSessions = useMemo(() => {
    const list: TeacherAttendanceSession[] = []
    for (const cls of classes) {
      if (historyClassFilter && String(cls.id) !== historyClassFilter) continue
      list.push(...(sessionsByClass[cls.id] ?? []))
    }
    return list.sort((a, b) => b.session_date.localeCompare(a.session_date))
  }, [classes, sessionsByClass, historyClassFilter])

  const frequentAbsences = useMemo(() => {
    const flagged: Array<{ name: string; studentNumber: string; course: string; attendancePct: number }> = []
    for (const cls of classes) {
      for (const stu of cls.roster) {
        if (stu.attendance_pct < 75) {
          flagged.push({
            name: `${stu.first_name} ${stu.last_name}`,
            studentNumber: stu.student_number,
            course: `${cls.course_code} (Sec ${cls.section})`,
            attendancePct: stu.attendance_pct,
          })
        }
      }
    }
    return flagged
  }, [classes])

  const exportAttendanceCsv = () => {
    if (!activeClass) return
    downloadCsv(
      `${activeClass.course_code}-attendance-${sessionDate}.csv`,
      ['Student ID', 'Full Name', 'Program', 'Session Date', 'Status', 'Cumulative %'],
      activeClass.roster.map((s) => [
        s.student_number,
        `${s.first_name} ${s.last_name}`,
        s.program,
        sessionDate,
        attendanceMap[s.id] ?? 'present',
        `${s.attendance_pct}%`,
      ]),
    )
  }

  const todayIso = new Date().toISOString().slice(0, 10)

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Schedule & Attendance"
          subtitle="Teaching calendar, single-column class attendance register, and attendance history"
          actions={
            <div className="btn-list no-print">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => window.print()}>
                <IconPrinter size={15} className="me-1" /> Print / PDF
              </button>
              {activeClass && (
                <button type="button" className="btn btn-outline-primary btn-sm" onClick={exportAttendanceCsv}>
                  <IconDownload size={15} className="me-1" /> Export Register (CSV/Excel)
                </button>
              )}
            </div>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <ul className="nav nav-tabs mb-3 no-print">
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'schedule' ? ' active' : ''}`} onClick={() => setTab('schedule')}>
              <IconCalendarEvent size={16} className="me-1" /> Teaching Schedule
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'record' ? ' active' : ''}`} onClick={() => setTab('record')}>
              <IconClipboardCheck size={16} className="me-1" /> Record Attendance
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'history' ? ' active' : ''}`} onClick={() => setTab('history')}>
              History &amp; Frequent Absences ({frequentAbsences.length})
            </button>
          </li>
        </ul>

        {loading ? (
          <LoadingState />
        ) : tab === 'schedule' ? (
          <div className="card">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <h2 className="card-title mb-0">Assigned Teaching Calendar</h2>
              <div className="btn-group btn-group-sm">
                {(['day', 'week', 'month', 'year'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`btn ${calView === v ? 'btn-primary' : 'btn-outline-secondary'} text-capitalize`}
                    onClick={() => setCalView(v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div className="card-body">
              {calView === 'week' && (
                <div className="timetable-grid">
                  <div className="timetable-cell-header">Day</div>
                  {WEEKDAYS.map((d) => (
                    <div className="timetable-cell-header" key={d}>{d}</div>
                  ))}
                  <div className="p-2 text-secondary small fw-semibold border-end">Classes</div>
                  {WEEKDAYS.map((day) => {
                    const slots = timetable.filter((t) => matchesWeekday(t.weekday, day))
                    return (
                      <div key={day} className="p-2 border-end" style={{ minHeight: 200 }}>
                        {slots.length ? (
                          slots.map((slot) => {
                            const submitted = (sessionsByClass[slot.offering_id] ?? []).some(
                              (s) => String(s.session_date).slice(0, 10) === todayIso,
                            )
                            return (
                              <div
                                key={slot.id}
                                className="timetable-slot-card"
                                style={{ cursor: 'pointer' }}
                                onClick={() => openAttendanceForOffering(slot.offering_id)}
                                title="Click to open attendance sheet"
                              >
                                <div className="fw-bold">{slot.course_code}</div>
                                <div className="text-truncate">{slot.course_title}</div>
                                <div className="text-secondary">
                                  {slot.starts_at.slice(0, 5)}–{slot.ends_at.slice(0, 5)}
                                </div>
                                <div className="text-secondary">{slot.room_name || slot.room || 'TBA'}</div>
                                <div className="mt-1">
                                  <StatusBadge status={submitted ? 'present' : 'pending'} />
                                </div>
                              </div>
                            )
                          })
                        ) : (
                          <div className="text-secondary small text-center py-4">—</div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {calView === 'day' && (
                <div>
                  <div className="btn-group btn-group-sm mb-3">
                    {WEEKDAYS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`btn ${selectedDay === d ? 'btn-primary' : 'btn-outline-secondary'}`}
                        onClick={() => setSelectedDay(d)}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                  <table className="table table-vcenter">
                    <thead><tr><th>Time</th><th>Course</th><th>Room</th><th>Today&apos;s Attendance</th><th></th></tr></thead>
                    <tbody>
                      {timetable.filter((t) => matchesWeekday(t.weekday, selectedDay)).map((slot) => {
                        const submitted = (sessionsByClass[slot.offering_id] ?? []).some(
                          (s) => String(s.session_date).slice(0, 10) === todayIso,
                        )
                        return (
                          <tr key={slot.id}>
                            <td className="fw-semibold">{slot.starts_at.slice(0, 5)} – {slot.ends_at.slice(0, 5)}</td>
                            <td>{slot.course_code} · {slot.course_title} (Sec {slot.section})</td>
                            <td>{slot.room_name || slot.room || 'TBA'}</td>
                            <td><StatusBadge status={submitted ? 'present' : 'pending'} /></td>
                            <td className="text-end">
                              <button type="button" className="btn btn-sm btn-primary" onClick={() => openAttendanceForOffering(slot.offering_id)}>
                                Open Attendance
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {(calView === 'month' || calView === 'year') && (
                <div className="row g-3">
                  {classes.map((cls) => (
                    <div className="col-md-4" key={cls.id}>
                      <div className="card card-sm bg-light">
                        <div className="card-body">
                          <div className="fw-bold">{cls.course_code} · Sec {cls.section}</div>
                          <div className="text-secondary small mb-2">{cls.course_title} · {cls.semester_name}</div>
                          <div className="small">Sessions recorded: {(sessionsByClass[cls.id] ?? []).length}</div>
                          <button type="button" className="btn btn-sm btn-outline-primary mt-2" onClick={() => openAttendanceForOffering(cls.id)}>
                            Take Attendance
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : tab === 'record' ? (
          <div className="card">
            <div className="card-body border-bottom">
              <div className="row g-3 align-items-end">
                <div className="col-md-4">
                  <label className="form-label">Assigned Class</label>
                  <select className="form-select" value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.course_code} · {c.course_title} (Sec {c.section})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label">Session Date</label>
                  <input type="date" className="form-control" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} />
                </div>
                <div className="col-md-3">
                  <label className="form-label">Topic (Optional)</label>
                  <input className="form-control" placeholder="Lecture / Lab topic" value={sessionTopic} onChange={(e) => setSessionTopic(e.target.value)} />
                </div>
                <div className="col-md-2">
                  <button type="button" className="btn btn-outline-success w-100" onClick={handleSelectAllPresent}>
                    <IconCheck size={15} className="me-1" /> All Present
                  </button>
                </div>
              </div>
            </div>

            {/* Summary & Search bar */}
            <div className="card-body border-bottom bg-light py-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div className="d-flex gap-2 flex-wrap">
                <span className="badge bg-green-lt text-green">Present: {summaryCounts.present}</span>
                <span className="badge bg-red-lt text-red">Absent: {summaryCounts.absent}</span>
                <span className="badge bg-yellow-lt text-yellow">Late: {summaryCounts.late}</span>
                <span className="badge bg-azure-lt text-azure">Excused: {summaryCounts.excused}</span>
              </div>
              <div className="input-icon" style={{ minWidth: 240 }}>
                <span className="input-icon-addon"><IconSearch size={15} /></span>
                <input
                  type="search"
                  className="form-control form-control-sm"
                  placeholder="Search student..."
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                />
              </div>
            </div>

            {/* Single-column spreadsheet-like list */}
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Student ID</th>
                    <th>Full Name</th>
                    <th>Attendance Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRoster.length ? (
                    filteredRoster.map((stu) => {
                      const current = attendanceMap[stu.id] ?? 'present'
                      return (
                        <tr key={stu.id}>
                          <td className="text-secondary fw-medium">{stu.student_number}</td>
                          <td className="fw-semibold">{stu.first_name} {stu.last_name}</td>
                          <td>
                            <div className="btn-group btn-group-sm" role="group" aria-label={`Attendance for ${stu.first_name}`}>
                              {(['present', 'absent', 'late', 'excused'] as const).map((status) => (
                                <button
                                  key={status}
                                  type="button"
                                  className={`btn text-capitalize ${
                                    current === status
                                      ? status === 'present'
                                        ? 'btn-success'
                                        : status === 'absent'
                                          ? 'btn-danger'
                                          : status === 'late'
                                            ? 'btn-warning'
                                            : 'btn-info'
                                      : 'btn-outline-secondary'
                                  }`}
                                  onClick={() => setAttendanceMap((prev) => ({ ...prev, [stu.id]: status }))}
                                >
                                  {status}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  ) : (
                    <tr>
                      <td colSpan={3} className="text-center text-secondary py-4">No students found in this class roster.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="card-footer d-flex justify-content-end">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!activeClass || !activeClass.roster.length}
                onClick={() => setConfirmOpen(true)}
              >
                Save &amp; Submit Attendance
              </button>
            </div>
          </div>
        ) : (
          <div className="row row-cards">
            <div className="col-lg-7">
              <div className="card">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h2 className="card-title mb-0">Attendance Session History</h2>
                  <select className="form-select form-select-sm w-auto" value={historyClassFilter} onChange={(e) => setHistoryClassFilter(e.target.value)}>
                    <option value="">All My Classes</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.course_code} (Sec {c.section})</option>)}
                  </select>
                </div>
                <table className="table table-vcenter card-table">
                  <thead><tr><th>Date</th><th>Course</th><th>Topic</th><th></th></tr></thead>
                  <tbody>
                    {allSessions.length ? allSessions.map((s) => (
                      <tr key={s.id}>
                        <td className="fw-semibold">{formatDate(s.session_date)}</td>
                        <td>{s.course_code} · Sec {s.section}</td>
                        <td>{s.topic ?? '—'}</td>
                        <td className="text-end">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => {
                              setSelectedClassId(String(s.offering_id))
                              setSessionDate(String(s.session_date).slice(0, 10))
                              setTab('record')
                            }}
                          >
                            Edit / View
                          </button>
                        </td>
                      </tr>
                    )) : <tr><td colSpan={4} className="text-center text-secondary py-4">No attendance sessions recorded.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="col-lg-5 d-flex flex-column gap-3">
              <div className="card">
                <div className="card-header"><h2 className="card-title mb-0">Frequently Absent Students (&lt;75%)</h2></div>
                <table className="table table-sm table-vcenter card-table">
                  <thead><tr><th>Student</th><th>Course</th><th>Rate</th></tr></thead>
                  <tbody>
                    {frequentAbsences.length ? frequentAbsences.map((f, i) => (
                      <tr key={`${f.studentNumber}-${i}`}>
                        <td><div className="fw-medium">{f.name}</div><div className="text-secondary small">{f.studentNumber}</div></td>
                        <td>{f.course}</td>
                        <td><span className="badge bg-red-lt text-red">{f.attendancePct}%</span></td>
                      </tr>
                    )) : <tr><td colSpan={3} className="text-center text-secondary py-3">No students below 75% attendance.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="card">
                <div className="card-header"><h2 className="card-title mb-0">Sessions per Class</h2></div>
                <div className="card-body">
                  <SimpleBarChart
                    data={classes.map((c) => ({
                      label: `${c.course_code} (Sec ${c.section})`,
                      value: (sessionsByClass[c.id] ?? []).length,
                    }))}
                    unit=" sessions"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={confirmOpen}
          title="Confirm Attendance Submission"
          message={`Save attendance for ${activeClass?.course_code ?? ''} on ${formatDate(sessionDate)}? Summary: ${summaryCounts.present} present, ${summaryCounts.absent} absent, ${summaryCounts.late} late, ${summaryCounts.excused} excused.`}
          confirmLabel="Confirm & Save"
          busy={saving}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleSaveAttendance}
        />
      </div>
    </div>
  )
}
