import { useCallback, useEffect, useState } from 'react'
import { IconCalendar, IconCalendarEvent, IconClipboardList, IconClock, IconEdit, IconPlus, IconTrash } from '@tabler/icons-react'
import {
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  SuccessAlert,
} from '../components/AdminUI'
import { adminApi, formatDate, formatDateTime, toInputDate } from '../services/adminApi'
import type { AcademicYear, LookupsResponse, Semester } from '../types/admin'

export default function AcademicCalendarPage() {
  const [tab, setTab] = useState<'years' | 'registration' | 'exams' | 'events'>('years')
  const [years, setYears] = useState<AcademicYear[]>([])
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [termConfigs, setTermConfigs] = useState<any[]>([])
  const [exams, setExams] = useState<any[]>([])
  const [events, setEvents] = useState<any[]>([])
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [modalType, setModalType] = useState<'year' | 'semester' | 'term' | 'exam' | 'event' | null>(null)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [yRes, sRes, tcRes, exRes, evRes, lkpRes] = await Promise.all([
        adminApi.get<{ academicYears: AcademicYear[] }>('/academic-years'),
        adminApi.get<{ semesters: Semester[] }>('/semesters'),
        adminApi.get<{ configurations: any[] }>('/term-configurations').catch(() => ({ configurations: [] })),
        adminApi.get<{ examSchedules: any[] }>('/exam-schedules').catch(() => ({ examSchedules: [] })),
        adminApi.get<{ events: any[] }>('/calendar-events').catch(() => ({ events: [] })),
        adminApi.getLookups(),
      ])
      setYears(yRes.academicYears)
      setSemesters(sRes.semesters)
      setTermConfigs(tcRes.configurations ?? [])
      setExams(exRes.examSchedules ?? [])
      setEvents(evRes.events ?? [])
      setLookups(lkpRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load academic calendar.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openModal = (type: 'year' | 'semester' | 'term' | 'exam' | 'event', initial: Record<string, string> = {}, id: number | null = null) => {
    setModalType(type)
    setEditId(id)
    setForm(initial)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!modalType) return
    setSaving(true)
    setError('')
    try {
      if (modalType === 'year') {
        const payload = { name: form.name, starts_on: form.starts_on || null, ends_on: form.ends_on || null, is_current: form.is_current === '1' }
        if (editId) await adminApi.put(`/academic-years/${editId}`, payload)
        else await adminApi.post('/academic-years', payload)
      } else if (modalType === 'semester') {
        const payload = {
          academic_year_id: Number(form.academic_year_id),
          name: form.name,
          starts_on: form.starts_on || null,
          ends_on: form.ends_on || null,
          is_current: form.is_current === '1',
        }
        if (editId) await adminApi.put(`/semesters/${editId}`, payload)
        else await adminApi.post('/semesters', payload)
      } else if (modalType === 'term') {
        const payload = {
          semester_id: Number(form.semester_id),
          registration_starts_on: form.registration_starts_on || null,
          registration_ends_on: form.registration_ends_on || null,
          exam_starts_on: form.exam_starts_on || null,
          exam_ends_on: form.exam_ends_on || null,
          is_registration_open: form.is_registration_open === '1' ? 1 : 0,
        }
        if (editId) await adminApi.put(`/term-configurations/${editId}`, payload)
        else await adminApi.post('/term-configurations', payload)
      } else if (modalType === 'exam') {
        const payload = {
          assessment_id: Number(form.assessment_id),
          exam_date: form.exam_date,
          starts_at: form.starts_at,
          ends_at: form.ends_at,
          room_id: form.room_id ? Number(form.room_id) : null,
          status: form.status || 'scheduled',
        }
        if (editId) await adminApi.put(`/exam-schedules/${editId}`, payload)
        else await adminApi.post('/exam-schedules', payload)
      } else if (modalType === 'event') {
        const payload = {
          title: form.title,
          event_type: form.event_type || 'deadline',
          starts_at: form.starts_at,
          ends_at: form.ends_at || null,
          location: form.location || null,
        }
        if (editId) await adminApi.put(`/calendar-events/${editId}`, payload)
        else await adminApi.post('/calendar-events', payload)
      }
      setModalType(null)
      setSuccess('Calendar record saved.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save calendar record.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (endpoint: string) => {
    try {
      await adminApi.delete(endpoint)
      setSuccess('Record deleted.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete record.')
    }
  }

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Academic Calendar"
          subtitle="Academic years, semesters, registration windows, examination schedules, deadlines, and holidays"
          actions={
            <div className="btn-list">
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => openModal('year')}>
                <IconPlus size={15} className="me-1" /> Academic Year
              </button>
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => openModal('semester')}>
                <IconPlus size={15} className="me-1" /> Semester
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openModal('event')}>
                <IconPlus size={15} className="me-1" /> Calendar Event
              </button>
            </div>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Academic Years" value={years.length} icon={IconCalendar} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Semesters" value={semesters.length} icon={IconClock} color="azure" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Scheduled Exams" value={exams.length} icon={IconClipboardList} color="purple" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Calendar Events & Holidays" value={events.length} icon={IconCalendarEvent} color="green" />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'years' ? ' active' : ''}`} onClick={() => setTab('years')}>
              Years &amp; Semesters
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'registration' ? ' active' : ''}`} onClick={() => setTab('registration')}>
              Registration Periods
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'exams' ? ' active' : ''}`} onClick={() => setTab('exams')}>
              Examination Schedules
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'events' ? ' active' : ''}`} onClick={() => setTab('events')}>
              Deadlines &amp; Holidays
            </button>
          </li>
        </ul>

        {loading ? (
          <LoadingState />
        ) : tab === 'years' ? (
          <div className="row row-cards">
            <div className="col-lg-5">
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title mb-0">Academic Years</h2>
                </div>
                <table className="table table-vcenter card-table">
                  <thead>
                    <tr>
                      <th>Year</th>
                      <th>Dates</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {years.map((y) => (
                      <tr key={y.id}>
                        <td className="fw-semibold">{y.name}</td>
                        <td className="small text-secondary">{formatDate(y.starts_on)} – {formatDate(y.ends_on)}</td>
                        <td>{y.is_current ? <span className="badge bg-green-lt text-green">Current</span> : <span className="badge bg-secondary-lt">Archived</span>}</td>
                        <td className="text-end">
                          <button type="button" className="btn btn-sm btn-ghost-secondary" onClick={() => openModal('year', { name: y.name, starts_on: toInputDate(y.starts_on), ends_on: toInputDate(y.ends_on), is_current: String(y.is_current) }, y.id)}>
                            <IconEdit size={14} />
                          </button>
                          <button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => handleDelete(`/academic-years/${y.id}`)}>
                            <IconTrash size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="col-lg-7">
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title mb-0">Semesters</h2>
                </div>
                <table className="table table-vcenter card-table">
                  <thead>
                    <tr>
                      <th>Semester</th>
                      <th>Academic Year</th>
                      <th>Dates</th>
                      <th>Current</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {semesters.map((s) => (
                      <tr key={s.id}>
                        <td className="fw-semibold">{s.name}</td>
                        <td>{s.academic_year_name ?? `Year #${s.academic_year_id}`}</td>
                        <td className="small text-secondary">{formatDate(s.starts_on)} – {formatDate(s.ends_on)}</td>
                        <td>{s.is_current ? <span className="badge bg-green-lt text-green">Active</span> : '—'}</td>
                        <td className="text-end">
                          <button type="button" className="btn btn-sm btn-ghost-secondary" onClick={() => openModal('semester', { academic_year_id: String(s.academic_year_id), name: s.name, starts_on: toInputDate(s.starts_on), ends_on: toInputDate(s.ends_on), is_current: String(s.is_current) }, s.id)}>
                            <IconEdit size={14} />
                          </button>
                          <button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => handleDelete(`/semesters/${s.id}`)}>
                            <IconTrash size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : tab === 'registration' ? (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h2 className="card-title mb-0">Registration &amp; Exam Windows</h2>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => openModal('term')}>
                <IconPlus size={14} className="me-1" /> Add Term Window
              </button>
            </div>
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Semester</th>
                    <th>Registration Window</th>
                    <th>Exam Window</th>
                    <th>Registration Open</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {termConfigs.length ? (
                    termConfigs.map((tc) => (
                      <tr key={tc.config_id ?? tc.id}>
                        <td className="fw-semibold">{semesters.find((s) => s.id === tc.semester_id)?.name ?? `Semester #${tc.semester_id}`}</td>
                        <td>{formatDate(tc.registration_starts_on)} – {formatDate(tc.registration_ends_on)}</td>
                        <td>{formatDate(tc.exam_starts_on)} – {formatDate(tc.exam_ends_on)}</td>
                        <td><StatusBadge status={tc.is_registration_open ? 'open' : 'inactive'} /></td>
                        <td className="text-end">
                          <button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => handleDelete(`/term-configurations/${tc.config_id ?? tc.id}`)}>
                            <IconTrash size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="text-center text-secondary py-4">No registration windows configured.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'exams' ? (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h2 className="card-title mb-0">Examination Schedules</h2>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => openModal('exam')}>
                <IconPlus size={14} className="me-1" /> Schedule Exam
              </button>
            </div>
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Course &amp; Assessment</th>
                    <th>Date &amp; Time</th>
                    <th>Room</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {exams.length ? (
                    exams.map((ex) => (
                      <tr key={ex.schedule_id}>
                        <td>
                          <div className="fw-semibold">{ex.course_code} · {ex.assessment_title}</div>
                          <div className="text-secondary small text-capitalize">{ex.assessment_type}</div>
                        </td>
                        <td>{formatDate(ex.exam_date)} · {ex.starts_at}–{ex.ends_at}</td>
                        <td>{ex.room_name ?? 'TBA'}</td>
                        <td><StatusBadge status={ex.status} /></td>
                        <td className="text-end">
                          <button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => handleDelete(`/exam-schedules/${ex.schedule_id}`)}>
                            <IconTrash size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="text-center text-secondary py-4">No examination schedules created.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h2 className="card-title mb-0">Academic Deadlines, Holidays &amp; Events</h2>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => openModal('event')}>
                <IconPlus size={14} className="me-1" /> Add Event
              </button>
            </div>
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Starts</th>
                    <th>Ends</th>
                    <th>Location</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {events.length ? (
                    events.map((ev) => (
                      <tr key={ev.event_id}>
                        <td className="fw-semibold">{ev.title}</td>
                        <td><span className="badge bg-azure-lt text-azure text-uppercase">{ev.event_type}</span></td>
                        <td>{formatDateTime(ev.starts_at)}</td>
                        <td>{formatDateTime(ev.ends_at)}</td>
                        <td>{ev.location ?? '—'}</td>
                        <td className="text-end">
                          <button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => handleDelete(`/calendar-events/${ev.event_id}`)}>
                            <IconTrash size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="text-center text-secondary py-4">No academic calendar events recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <Modal
          open={Boolean(modalType)}
          title={`${editId ? 'Edit' : 'Add'} ${modalType ?? ''}`}
          onClose={() => setModalType(null)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setModalType(null)}>Cancel</button>
              <button type="submit" form="cal-form" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
            </>
          }
        >
          <form id="cal-form" onSubmit={handleSave} className="row g-3">
            {modalType === 'year' && (
              <>
                <div className="col-12">
                  <label className="form-label required">Academic Year Name</label>
                  <input className="form-control" required placeholder="e.g. 2025/2026" value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Starts On</label>
                  <input type="date" className="form-control" value={form.starts_on ?? ''} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Ends On</label>
                  <input type="date" className="form-control" value={form.ends_on ?? ''} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-check">
                    <input type="checkbox" className="form-check-input" checked={form.is_current === '1'} onChange={(e) => setForm({ ...form, is_current: e.target.checked ? '1' : '0' })} />
                    <span className="form-check-label">Set as Current Academic Year</span>
                  </label>
                </div>
              </>
            )}
            {modalType === 'semester' && (
              <>
                <div className="col-md-6">
                  <label className="form-label required">Academic Year</label>
                  <select className="form-select" required value={form.academic_year_id ?? ''} onChange={(e) => setForm({ ...form, academic_year_id: e.target.value })}>
                    <option value="">Select year...</option>
                    {years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label required">Semester Name</label>
                  <input className="form-control" required placeholder="Semester I" value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Starts On</label>
                  <input type="date" className="form-control" value={form.starts_on ?? ''} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Ends On</label>
                  <input type="date" className="form-control" value={form.ends_on ?? ''} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-check">
                    <input type="checkbox" className="form-check-input" checked={form.is_current === '1'} onChange={(e) => setForm({ ...form, is_current: e.target.checked ? '1' : '0' })} />
                    <span className="form-check-label">Set as Current Semester</span>
                  </label>
                </div>
              </>
            )}
            {modalType === 'term' && (
              <>
                <div className="col-12">
                  <label className="form-label required">Semester</label>
                  <select className="form-select" required value={form.semester_id ?? ''} onChange={(e) => setForm({ ...form, semester_id: e.target.value })}>
                    <option value="">Select semester...</option>
                    {semesters.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.academic_year_name ?? ''})</option>)}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Registration Starts</label>
                  <input type="date" className="form-control" value={form.registration_starts_on ?? ''} onChange={(e) => setForm({ ...form, registration_starts_on: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Registration Ends</label>
                  <input type="date" className="form-control" value={form.registration_ends_on ?? ''} onChange={(e) => setForm({ ...form, registration_ends_on: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Exams Start</label>
                  <input type="date" className="form-control" value={form.exam_starts_on ?? ''} onChange={(e) => setForm({ ...form, exam_starts_on: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Exams End</label>
                  <input type="date" className="form-control" value={form.exam_ends_on ?? ''} onChange={(e) => setForm({ ...form, exam_ends_on: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-check">
                    <input type="checkbox" className="form-check-input" checked={form.is_registration_open === '1'} onChange={(e) => setForm({ ...form, is_registration_open: e.target.checked ? '1' : '0' })} />
                    <span className="form-check-label">Registration Open</span>
                  </label>
                </div>
              </>
            )}
            {modalType === 'exam' && (
              <>
                <div className="col-12">
                  <label className="form-label required">Assessment</label>
                  <select className="form-select" required value={form.assessment_id ?? ''} onChange={(e) => setForm({ ...form, assessment_id: e.target.value })}>
                    <option value="">Select assessment...</option>
                    {lookups?.assessments.map((a) => <option key={a.id} value={a.id}>{a.course_code} · {a.title}</option>)}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label required">Date</label>
                  <input type="date" className="form-control" required value={form.exam_date ?? ''} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label required">Starts At</label>
                  <input type="time" className="form-control" required value={form.starts_at ?? ''} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label required">Ends At</label>
                  <input type="time" className="form-control" required value={form.ends_at ?? ''} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label">Room</label>
                  <select className="form-select" value={form.room_id ?? ''} onChange={(e) => setForm({ ...form, room_id: e.target.value })}>
                    <option value="">Select room...</option>
                    {lookups?.rooms.map((r) => <option key={r.room_id} value={r.room_id}>{r.room_name} ({r.room_code})</option>)}
                  </select>
                </div>
              </>
            )}
            {modalType === 'event' && (
              <>
                <div className="col-md-8">
                  <label className="form-label required">Event Title</label>
                  <input className="form-control" required value={form.title ?? ''} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Type</label>
                  <select className="form-select" value={form.event_type ?? 'deadline'} onChange={(e) => setForm({ ...form, event_type: e.target.value })}>
                    <option value="deadline">Deadline</option>
                    <option value="holiday">Holiday</option>
                    <option value="registration">Registration</option>
                    <option value="ceremony">Ceremony</option>
                    <option value="meeting">Meeting</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label required">Starts At</label>
                  <input type="datetime-local" className="form-control" required value={form.starts_at ?? ''} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Ends At</label>
                  <input type="datetime-local" className="form-control" value={form.ends_at ?? ''} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label">Location</label>
                  <input className="form-control" value={form.location ?? ''} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                </div>
              </>
            )}
          </form>
        </Modal>
      </div>
    </div>
  )
}
