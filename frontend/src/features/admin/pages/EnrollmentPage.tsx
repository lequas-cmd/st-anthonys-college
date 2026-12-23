import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconBooks, IconChecks, IconPlus, IconTrash, IconUsersGroup } from '@tabler/icons-react'
import {
  DataTable,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  PlaceholderBanner,
  SimpleBarChart,
  StatCard,
  StatusBadge,
  SuccessAlert,
  type DataColumn,
} from '../components/AdminUI'
import { PLACEHOLDER_PREREQUISITES } from '../data/placeholders'
import { adminApi, formatDate } from '../services/adminApi'
import type { LookupsResponse, StudentRecord } from '../types/admin'

type EnrollmentRow = {
  id: number
  student_id: number
  offering_id: number
  enrolled_at: string
  status: string
  student_number: string
  first_name: string
  last_name: string
  course_code: string
  course_title: string
  section: string
}

export default function EnrollmentPage() {
  const [tab, setTab] = useState<'courses' | 'cohorts' | 'monitoring'>('courses')
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([])
  const [academicEnrollments, setAcademicEnrollments] = useState<any[]>([])
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Filters
  const [offeringFilter, setOfferingFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Individual enrollment modal
  const [indivOpen, setIndivOpen] = useState(false)
  const [indivStudentId, setIndivStudentId] = useState('')
  const [indivOfferingId, setIndivOfferingId] = useState('')
  const [saving, setSaving] = useState(false)

  // Bulk cohort enrollment modal
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkCohortId, setBulkCohortId] = useState('')
  const [bulkOfferingId, setBulkOfferingId] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [enrRes, aeRes, stuRes, lkpRes] = await Promise.all([
        adminApi.get<{ enrollments: EnrollmentRow[] }>('/enrollments'),
        adminApi.get<{ academicEnrollments: any[] }>('/academic-enrollments').catch(() => ({ academicEnrollments: [] })),
        adminApi.get<{ students: StudentRecord[] }>('/students?limit=200'),
        adminApi.getLookups(),
      ])
      setEnrollments(enrRes.enrollments)
      setAcademicEnrollments(aeRes.academicEnrollments ?? [])
      setStudents(stuRes.students)
      setLookups(lkpRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load enrollments.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredEnrollments = useMemo(() => {
    return enrollments.filter((e) => {
      if (offeringFilter && String(e.offering_id) !== offeringFilter) return false
      if (statusFilter && e.status !== statusFilter) return false
      return true
    })
  }, [enrollments, offeringFilter, statusFilter])

  const prereqWarning = useMemo(() => {
    if (!indivOfferingId || !lookups) return null
    const off = lookups.offerings.find((o) => String(o.id) === indivOfferingId)
    if (!off) return null
    const rule = PLACEHOLDER_PREREQUISITES.find((r) => r.courseCode === off.course_code)
    if (!rule) return null
    return `Sample prerequisite rule: ${rule.courseCode} requires ${rule.prerequisiteCodes.join(', ')} (min grade ${rule.minGrade}).`
  }, [indivOfferingId, lookups])

  const handleIndividualEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!indivStudentId || !indivOfferingId) return
    setSaving(true)
    setError('')
    try {
      await adminApi.post('/enrollments', {
        student_id: Number(indivStudentId),
        offering_id: Number(indivOfferingId),
        status: 'enrolled',
      })
      setIndivOpen(false)
      setSuccess('Student enrolled in course offering.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to enroll student.')
    } finally {
      setSaving(false)
    }
  }

  const handleBulkEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bulkCohortId || !bulkOfferingId) return
    const cohortStudents = students.filter((s) => String(s.classGroupId ?? '') === bulkCohortId && s.status === 'active')
    if (!cohortStudents.length) {
      setError('No active students found in the selected cohort.')
      return
    }
    setBulkBusy(true)
    setError('')
    let added = 0
    let skipped = 0
    try {
      for (const stu of cohortStudents) {
        const already = enrollments.some(
          (en) => en.student_id === stu.id && String(en.offering_id) === bulkOfferingId && en.status === 'enrolled',
        )
        if (already) {
          skipped++
          continue
        }
        await adminApi.post('/enrollments', {
          student_id: stu.id,
          offering_id: Number(bulkOfferingId),
          status: 'enrolled',
        })
        added++
      }
      setBulkOpen(false)
      setSuccess(`Bulk cohort enrollment finished: ${added} enrolled, ${skipped} already enrolled.`)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk enrollment encountered an error.')
    } finally {
      setBulkBusy(false)
    }
  }

  const handleToggleDrop = async (row: EnrollmentRow) => {
    const nextStatus = row.status === 'enrolled' ? 'dropped' : 'enrolled'
    try {
      await adminApi.put(`/enrollments/${row.id}`, { status: nextStatus })
      setSuccess(`Enrollment #${row.id} marked as ${nextStatus}.`)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update enrollment.')
    }
  }

  const handleDeleteEnrollment = async (id: number) => {
    try {
      await adminApi.delete(`/enrollments/${id}`)
      setSuccess('Enrollment record removed.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete enrollment.')
    }
  }

  const offeringStats = useMemo(() => {
    if (!lookups) return []
    return lookups.offerings.map((o) => {
      const count = enrollments.filter((e) => e.offering_id === o.id && e.status === 'enrolled').length
      const cap = o.capacity ?? 40
      return {
        id: o.id,
        label: `${o.course_code} (Sec ${o.section})`,
        enrolled: count,
        capacity: cap,
        pct: Math.min(100, Math.round((count / Math.max(1, cap)) * 100)),
      }
    })
  }, [lookups, enrollments])

  const columns: DataColumn<EnrollmentRow>[] = [
    {
      key: 'student',
      label: 'Student',
      sortValue: (r) => `${r.first_name} ${r.last_name}`,
      exportValue: (r) => `${r.student_number} - ${r.first_name} ${r.last_name}`,
      render: (r) => (
        <div>
          <div className="fw-semibold">
            {r.first_name} {r.last_name}
          </div>
          <div className="text-secondary small">{r.student_number}</div>
        </div>
      ),
    },
    {
      key: 'course',
      label: 'Course Offering',
      sortValue: (r) => r.course_code,
      exportValue: (r) => `${r.course_code} - ${r.course_title} (Sec ${r.section})`,
      render: (r) => (
        <div>
          <span className="fw-medium">{r.course_code}</span> · {r.course_title}
          <div className="text-secondary small">Section {r.section}</div>
        </div>
      ),
    },
    {
      key: 'enrolled_at',
      label: 'Enrolled On',
      sortValue: (r) => r.enrolled_at,
      exportValue: (r) => formatDate(r.enrolled_at),
      render: (r) => formatDate(r.enrolled_at),
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => r.status,
      exportValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      label: 'Add / Drop',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button type="button" className="btn btn-sm btn-outline-warning" onClick={() => handleToggleDrop(r)}>
            {r.status === 'enrolled' ? 'Drop' : 'Re-enroll'}
          </button>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteEnrollment(r.id)}>
            <IconTrash size={14} />
          </button>
        </div>
      ),
    },
  ]

  const enrolledCount = enrollments.filter((e) => e.status === 'enrolled').length
  const droppedCount = enrollments.filter((e) => e.status === 'dropped').length

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Enrollment Management"
          subtitle="Course registrations, bulk cohort enrollment, add/drop workflows, and offering capacity monitoring"
          actions={
            <div className="btn-list">
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setBulkOpen(true)}>
                <IconUsersGroup size={16} className="me-1" /> Bulk Enroll Cohort
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setIndivOpen(true)}>
                <IconPlus size={16} className="me-1" /> Individual Enrollment
              </button>
            </div>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Active Course Enrollments" value={enrolledCount} icon={IconChecks} color="green" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Dropped / Withdrawn" value={droppedCount} icon={IconBooks} color="orange" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Academic Year Registrations" value={academicEnrollments.length} icon={IconUsersGroup} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Open Offerings" value={lookups?.offerings.length ?? 0} icon={IconBooks} color="azure" />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'courses' ? ' active' : ''}`} onClick={() => setTab('courses')}>
              Course Registrations
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'cohorts' ? ' active' : ''}`} onClick={() => setTab('cohorts')}>
              Academic Year / Cohort Enrollments
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'monitoring' ? ' active' : ''}`} onClick={() => setTab('monitoring')}>
              Capacity &amp; Monitoring
            </button>
          </li>
        </ul>

        {loading ? (
          <LoadingState />
        ) : tab === 'courses' ? (
          <DataTable
            rows={filteredEnrollments}
            columns={columns}
            rowKey={(r) => r.id}
            searchPlaceholder="Search student or course..."
            exportFileName="course-enrollments.csv"
            filterSlot={
              <div className="row g-2">
                <div className="col-sm-6 col-md-5">
                  <select className="form-select form-select-sm" value={offeringFilter} onChange={(e) => setOfferingFilter(e.target.value)}>
                    <option value="">All Offerings</option>
                    {lookups?.offerings.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.course_code} · {o.course_title} (Sec {o.section})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-sm-6 col-md-3">
                  <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">All Statuses</option>
                    <option value="enrolled">Enrolled</option>
                    <option value="dropped">Dropped</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
            }
          />
        ) : tab === 'cohorts' ? (
          <div className="card">
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Academic Year</th>
                    <th>Program</th>
                    <th>Class Group</th>
                    <th>Level</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {academicEnrollments.length ? (
                    academicEnrollments.map((ae) => (
                      <tr key={ae.academic_enrollment_id}>
                        <td>
                          <div className="fw-semibold">{ae.first_name} {ae.last_name}</div>
                          <div className="text-secondary small">{ae.student_number}</div>
                        </td>
                        <td>{ae.academic_year_name ?? '—'}</td>
                        <td>{ae.program_name ?? '—'}</td>
                        <td>{ae.group_name ?? '—'}</td>
                        <td>Year {ae.level_number}</td>
                        <td><StatusBadge status={ae.enrollment_status} /></td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="text-center text-secondary py-4">No academic year enrollments found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="row row-cards">
            <div className="col-lg-7">
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title mb-0">Offering Seat Utilization</h2>
                </div>
                <div className="card-body">
                  <SimpleBarChart data={offeringStats.slice(0, 10).map((s) => ({ label: s.label, value: s.enrolled }))} unit=" students" />
                </div>
              </div>
            </div>
            <div className="col-lg-5">
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title mb-0">Capacity Overview</h2>
                </div>
                <div className="table-responsive">
                  <table className="table table-sm table-vcenter card-table">
                    <thead>
                      <tr>
                        <th>Offering</th>
                        <th>Enrolled / Cap</th>
                        <th>Fill</th>
                      </tr>
                    </thead>
                    <tbody>
                      {offeringStats.slice(0, 10).map((s) => (
                        <tr key={s.id}>
                          <td>{s.label}</td>
                          <td>{s.enrolled} / {s.capacity}</td>
                          <td>
                            <span className={`badge ${s.pct >= 90 ? 'bg-red-lt text-red' : 'bg-blue-lt text-blue'}`}>{s.pct}%</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Individual Enrollment Modal */}
        <Modal
          open={indivOpen}
          title="Individual Course Enrollment"
          onClose={() => setIndivOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setIndivOpen(false)}>Cancel</button>
              <button type="submit" form="indiv-enroll-form" className="btn btn-primary" disabled={saving}>{saving ? 'Enrolling...' : 'Enroll Student'}</button>
            </>
          }
        >
          <form id="indiv-enroll-form" onSubmit={handleIndividualEnroll} className="row g-3">
            <div className="col-12">
              <label className="form-label required">Student</label>
              <select className="form-select" required value={indivStudentId} onChange={(e) => setIndivStudentId(e.target.value)}>
                <option value="">Select student...</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.studentNumber})</option>
                ))}
              </select>
            </div>
            <div className="col-12">
              <label className="form-label required">Course Offering</label>
              <select className="form-select" required value={indivOfferingId} onChange={(e) => setIndivOfferingId(e.target.value)}>
                <option value="">Select offering...</option>
                {lookups?.offerings.map((o) => (
                  <option key={o.id} value={o.id}>{o.course_code} · {o.course_title} (Sec {o.section})</option>
                ))}
              </select>
            </div>
            {prereqWarning && (
              <div className="col-12">
                <PlaceholderBanner title="Prerequisite Check (Preview)" message={prereqWarning} />
              </div>
            )}
          </form>
        </Modal>

        {/* Bulk Cohort Enrollment Modal */}
        <Modal
          open={bulkOpen}
          title="Bulk Enroll Class Cohort"
          onClose={() => setBulkOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setBulkOpen(false)}>Cancel</button>
              <button type="submit" form="bulk-enroll-form" className="btn btn-primary" disabled={bulkBusy}>{bulkBusy ? 'Enrolling...' : 'Run Bulk Enrollment'}</button>
            </>
          }
        >
          <form id="bulk-enroll-form" onSubmit={handleBulkEnroll} className="row g-3">
            <div className="col-12">
              <label className="form-label required">Class Cohort</label>
              <select className="form-select" required value={bulkCohortId} onChange={(e) => setBulkCohortId(e.target.value)}>
                <option value="">Select cohort...</option>
                {lookups?.classGroups.map((cg) => (
                  <option key={cg.class_group_id} value={cg.class_group_id}>{cg.group_name} ({cg.program_name})</option>
                ))}
              </select>
            </div>
            <div className="col-12">
              <label className="form-label required">Target Course Offering</label>
              <select className="form-select" required value={bulkOfferingId} onChange={(e) => setBulkOfferingId(e.target.value)}>
                <option value="">Select offering...</option>
                {lookups?.offerings.map((o) => (
                  <option key={o.id} value={o.id}>{o.course_code} · {o.course_title} (Sec {o.section})</option>
                ))}
              </select>
            </div>
          </form>
        </Modal>
      </div>
    </div>
  )
}
