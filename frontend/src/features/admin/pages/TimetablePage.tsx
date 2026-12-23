import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconAlertTriangle, IconBuilding, IconClock, IconPlus, IconTrash, IconUserCheck } from '@tabler/icons-react'
import {
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  SimpleBarChart,
  StatCard,
  SuccessAlert,
} from '../components/AdminUI'
import { adminApi } from '../services/adminApi'
import type { CourseOffering, LookupsResponse, RoomItem } from '../types/admin'
import { matchesWeekday, normalizeWeekday, weekdayToNumber } from '../../../utils/weekday'

type TimetableEntry = {
  id: number
  offering_id: number
  weekday: number | string
  starts_at: string
  ends_at: string
  room: string | null
  room_id: number | null
  schedule_status: string
  room_name?: string | null
  room_code?: string | null
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart < bEnd && bStart < aEnd
}

export default function TimetablePage() {
  const [view, setView] = useState<'weekly' | 'daily' | 'monthly' | 'utilization'>('weekly')
  const [selectedDay, setSelectedDay] = useState('Mon')
  const [entries, setEntries] = useState<TimetableEntry[]>([])
  const [offerings, setOfferings] = useState<CourseOffering[]>([])
  const [rooms, setRooms] = useState<RoomItem[]>([])
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    offering_id: '',
    weekday: 'Mon',
    starts_at: '09:00',
    ends_at: '11:00',
    room_id: '',
  })
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [ttRes, offRes, rmRes, lkpRes] = await Promise.all([
        adminApi.get<{ entries: TimetableEntry[] }>('/timetable'),
        adminApi.get<{ offerings: CourseOffering[] }>('/offerings'),
        adminApi.get<{ rooms: RoomItem[] }>('/rooms'),
        adminApi.getLookups(),
      ])
      setEntries(ttRes.entries)
      setOfferings(offRes.offerings)
      setRooms(rmRes.rooms)
      setLookups(lkpRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load timetable.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const enrichedEntries = useMemo(() => {
    return entries.map((e) => {
      const off = offerings.find((o) => o.id === e.offering_id)
      const teacherName = off ? `${off.teacher_first ?? ''} ${off.teacher_last ?? ''}`.trim() || 'TBA' : 'TBA'
      return {
        ...e,
        courseCode: off?.course_code ?? `Offering #${e.offering_id}`,
        courseTitle: off?.course_title ?? '',
        section: off?.section ?? '',
        teacherId: off?.teacher_id ?? null,
        teacherName,
        roomLabel: e.room_name || e.room_code || e.room || 'TBA',
      }
    })
  }, [entries, offerings])

  // Detect room & teacher scheduling conflicts
  const conflictIds = useMemo(() => {
    const ids = new Set<number>()
    for (let i = 0; i < enrichedEntries.length; i++) {
      for (let j = i + 1; j < enrichedEntries.length; j++) {
        const a = enrichedEntries[i]
        const b = enrichedEntries[j]
        if (normalizeWeekday(a.weekday) !== normalizeWeekday(b.weekday)) continue
        if (!timesOverlap(a.starts_at, a.ends_at, b.starts_at, b.ends_at)) continue
        const sameRoom = a.room_id && b.room_id && a.room_id === b.room_id
        const sameTeacher = a.teacherId && b.teacherId && a.teacherId === b.teacherId
        if (sameRoom || sameTeacher) {
          ids.add(a.id)
          ids.add(b.id)
        }
      }
    }
    return ids
  }, [enrichedEntries])

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.offering_id) return
    setSaving(true)
    setError('')
    try {
      const rm = rooms.find((r) => String(r.room_id) === form.room_id)
      await adminApi.post('/timetable', {
        offering_id: Number(form.offering_id),
        weekday: weekdayToNumber(form.weekday) ?? 1,
        starts_at: form.starts_at,
        ends_at: form.ends_at,
        room_id: form.room_id ? Number(form.room_id) : null,
        room: rm?.room_name ?? null,
        schedule_status: 'active',
      })
      setModalOpen(false)
      setSuccess('Timetable slot added.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add timetable slot.')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteSlot = async (id: number) => {
    try {
      await adminApi.delete(`/timetable/${id}`)
      setSuccess('Timetable slot removed.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove timetable slot.')
    }
  }

  const roomUtilization = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of enrichedEntries) {
      map.set(e.roomLabel, (map.get(e.roomLabel) ?? 0) + 1)
    }
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }))
  }, [enrichedEntries])

  const teacherLoad = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of enrichedEntries) {
      map.set(e.teacherName, (map.get(e.teacherName) ?? 0) + 1)
    }
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }))
  }, [enrichedEntries])

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Timetable Management"
          subtitle="Schedule builder, classroom & instructor assignments, conflict detection, and utilization"
          actions={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
              <IconPlus size={16} className="me-1" /> Add Schedule Slot
            </button>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Scheduled Slots" value={entries.length} icon={IconClock} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Active Rooms" value={rooms.length} icon={IconBuilding} color="green" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Scheduled Offerings" value={new Set(entries.map((e) => e.offering_id)).size} icon={IconUserCheck} color="azure" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard
              label="Detected Conflicts"
              value={conflictIds.size}
              icon={IconAlertTriangle}
              color={conflictIds.size > 0 ? 'red' : 'green'}
            />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          {([
            ['weekly', 'Weekly Grid'],
            ['daily', 'Daily View'],
            ['monthly', 'Monthly Overview'],
            ['utilization', 'Room & Teacher Utilization'],
          ] as const).map(([key, label]) => (
            <li className="nav-item" key={key}>
              <button type="button" className={`nav-link${view === key ? ' active' : ''}`} onClick={() => setView(key)}>
                {label}
              </button>
            </li>
          ))}
        </ul>

        {loading ? (
          <LoadingState />
        ) : view === 'weekly' ? (
          <div className="card">
            <div className="card-body p-0">
              <div className="timetable-grid">
                <div className="timetable-cell-header">Day</div>
                {WEEKDAYS.map((day) => (
                  <div className="timetable-cell-header" key={day}>
                    {day}
                  </div>
                ))}
                <div className="p-2 text-secondary small fw-semibold border-end">Slots</div>
                {WEEKDAYS.map((day) => {
                  const daySlots = enrichedEntries.filter((e) => matchesWeekday(e.weekday, day))
                  return (
                    <div key={day} className="p-2 border-end" style={{ minHeight: 220 }}>
                      {daySlots.length ? (
                        daySlots.map((slot) => (
                          <div key={slot.id} className={`timetable-slot-card${conflictIds.has(slot.id) ? ' conflict' : ''}`}>
                            <div className="d-flex justify-content-between align-items-start">
                              <span className="fw-bold">{slot.courseCode}</span>
                              <button
                                type="button"
                                className="btn btn-link p-0 text-danger"
                                onClick={() => handleDeleteSlot(slot.id)}
                                title="Remove slot"
                              >
                                <IconTrash size={13} />
                              </button>
                            </div>
                            <div className="text-truncate">{slot.courseTitle}</div>
                            <div className="text-secondary">
                              {slot.starts_at.slice(0, 5)}–{slot.ends_at.slice(0, 5)}
                            </div>
                            <div className="text-secondary">
                              {slot.roomLabel} · {slot.teacherName}
                            </div>
                            {conflictIds.has(slot.id) && (
                              <div className="text-danger fw-bold mt-1">Conflict detected</div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="text-secondary small text-center py-4">—</div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : view === 'daily' ? (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h2 className="card-title mb-0">Daily Schedule</h2>
              <div className="btn-group btn-group-sm">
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
            </div>
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Course</th>
                    <th>Instructor</th>
                    <th>Room</th>
                    <th>Conflict</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {enrichedEntries.filter((e) => matchesWeekday(e.weekday, selectedDay)).length ? (
                    enrichedEntries
                      .filter((e) => matchesWeekday(e.weekday, selectedDay))
                      .map((slot) => (
                        <tr key={slot.id}>
                          <td className="fw-semibold">{slot.starts_at.slice(0, 5)} – {slot.ends_at.slice(0, 5)}</td>
                          <td>{slot.courseCode} · {slot.courseTitle} (Sec {slot.section})</td>
                          <td>{slot.teacherName}</td>
                          <td>{slot.roomLabel}</td>
                          <td>
                            {conflictIds.has(slot.id) ? (
                              <span className="badge bg-red-lt text-red">Conflict</span>
                            ) : (
                              <span className="badge bg-green-lt text-green">Clear</span>
                            )}
                          </td>
                          <td className="text-end">
                            <button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => handleDeleteSlot(slot.id)}>
                              <IconTrash size={14} />
                            </button>
                          </td>
                        </tr>
                      ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="text-center text-secondary py-4">No classes scheduled on {selectedDay}.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : view === 'monthly' ? (
          <div className="card">
            <div className="card-header">
              <h2 className="card-title mb-0">Monthly Recurring Timetable Summary</h2>
            </div>
            <div className="card-body">
              <div className="row g-3">
                {WEEKDAYS.map((day) => {
                  const count = enrichedEntries.filter((e) => matchesWeekday(e.weekday, day)).length
                  return (
                    <div className="col-md-4 col-lg-2" key={day}>
                      <div className="card card-sm bg-light">
                        <div className="card-body text-center">
                          <div className="fw-bold">{day}</div>
                          <div className="h2 my-1 text-blue">{count}</div>
                          <div className="text-secondary small">weekly sessions</div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="row row-cards">
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header">
                  <h2 className="card-title mb-0">Classroom Utilization (Sessions/Week)</h2>
                </div>
                <div className="card-body">
                  <SimpleBarChart data={roomUtilization} unit=" slots" color="#206bc4" />
                </div>
              </div>
            </div>
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header">
                  <h2 className="card-title mb-0">Instructor Timetable Load</h2>
                </div>
                <div className="card-body">
                  <SimpleBarChart data={teacherLoad} unit=" slots" color="#2fb344" />
                </div>
              </div>
            </div>
          </div>
        )}

        <Modal
          open={modalOpen}
          title="Add Timetable Slot"
          onClose={() => setModalOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" form="tt-form" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Slot'}</button>
            </>
          }
        >
          <form id="tt-form" onSubmit={handleAddSlot} className="row g-3">
            <div className="col-12">
              <label className="form-label required">Course Offering</label>
              <select className="form-select" required value={form.offering_id} onChange={(e) => setForm({ ...form, offering_id: e.target.value })}>
                <option value="">Select offering...</option>
                {lookups?.offerings.map((o) => (
                  <option key={o.id} value={o.id}>{o.course_code} · {o.course_title} (Sec {o.section})</option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label required">Weekday</label>
              <select className="form-select" value={form.weekday} onChange={(e) => setForm({ ...form, weekday: e.target.value })}>
                {WEEKDAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label required">Starts At</label>
              <input type="time" className="form-control" required value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label required">Ends At</label>
              <input type="time" className="form-control" required value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label">Classroom</label>
              <select className="form-select" value={form.room_id} onChange={(e) => setForm({ ...form, room_id: e.target.value })}>
                <option value="">Select room...</option>
                {rooms.map((r) => <option key={r.room_id} value={r.room_id}>{r.room_name} ({r.room_code}) · Cap {r.capacity ?? '—'}</option>)}
              </select>
            </div>
          </form>
        </Modal>
      </div>
    </div>
  )
}
