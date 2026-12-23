import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  IconEdit,
  IconEye,
  IconFileUpload,
  IconPlus,
  IconSchool,
  IconTransfer,
  IconUserCheck,
  IconUserOff,
} from '@tabler/icons-react'
import {
  ConfirmDialog,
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
import { PLACEHOLDER_PROGRESSION_ELIGIBILITY } from '../data/placeholders'
import { adminApi, formatDate, toInputDate } from '../services/adminApi'
import type { LookupsResponse, StudentRecord } from '../types/admin'

type StudentFormState = {
  student_number: string
  first_name: string
  middle_name: string
  last_name: string
  program_id: string
  class_group_id: string
  enrollment_year: string
  date_of_birth: string
  gender: string
  phone: string
  email: string
  address: string
  status: string
}

const emptyForm: StudentFormState = {
  student_number: '',
  first_name: '',
  middle_name: '',
  last_name: '',
  program_id: '',
  class_group_id: '',
  enrollment_year: String(new Date().getFullYear()),
  date_of_birth: '',
  gender: '',
  phone: '',
  email: '',
  address: '',
  status: 'active',
}

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [programFilter, setProgramFilter] = useState('')
  const [cohortFilter, setCohortFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Form Modal
  const [formOpen, setFormOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null)
  const [form, setForm] = useState<StudentFormState>(emptyForm)
  const [saving, setSaving] = useState(false)

  // CSV Import Modal
  const [importOpen, setImportOpen] = useState(false)
  const [csvText, setCsvText] = useState('student_number,first_name,last_name,program,enrollment_year,email,phone\n')
  const [importing, setImporting] = useState(false)

  // Profile Modal
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileTab, setProfileTab] = useState<'info' | 'history' | 'attendance' | 'grades' | 'documents'>('info')
  const [profileData, setProfileData] = useState<{
    student: StudentRecord
    academicEnrollments: Array<{
      id: number
      programName: string | null
      academicYearName: string | null
      classGroupName: string | null
      levelNumber: number
      enrollmentStatus: string
      startDate: string | null
    }>
    attendance: Array<{ courseCode: string; courseTitle: string; totalSessions: number; attendanceRate: number }>
    grades: Array<{ grade_id: number; assessment_title: string; score: number | null; max_score: number; workflow_status: string }>
    documents: Array<{ document_id: number; document_type: string; file_name: string; file_url: string | null; generated_at: string }>
  } | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)

  // Status / Transfer / Promotion dialog
  const [statusTarget, setStatusTarget] = useState<{ student: StudentRecord; nextStatus: string } | null>(null)
  const [busyStatus, setBusyStatus] = useState(false)

  // Add student document
  const [docType, setDocType] = useState('Transcript')
  const [docName, setDocName] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [stuRes, lkpRes] = await Promise.all([
        adminApi.get<{ students: StudentRecord[] }>('/students?limit=200'),
        adminApi.getLookups(),
      ])
      setStudents(stuRes.students)
      setLookups(lkpRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student directory.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter((s) => {
      if (departmentFilter && String(s.departmentId ?? '') !== departmentFilter) return false
      if (programFilter && String(s.programId ?? '') !== programFilter) return false
      if (cohortFilter && String(s.classGroupId ?? '') !== cohortFilter) return false
      if (statusFilter && s.status !== statusFilter) return false
      if (q) {
        const hay = `${s.studentNumber} ${s.name} ${s.program} ${s.email ?? ''} ${s.phone ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [students, departmentFilter, programFilter, cohortFilter, statusFilter, search])

  const openCreate = () => {
    setEditingStudent(null)
    setForm({
      ...emptyForm,
      student_number: `ST-${new Date().getFullYear()}-${String(students.length + 101).padStart(3, '0')}`,
    })
    setFormOpen(true)
  }

  const openEdit = (student: StudentRecord) => {
    setEditingStudent(student)
    setForm({
      student_number: student.studentNumber,
      first_name: student.firstName,
      middle_name: student.middleName ?? '',
      last_name: student.lastName,
      program_id: student.programId ? String(student.programId) : '',
      class_group_id: student.classGroupId ? String(student.classGroupId) : '',
      enrollment_year: student.enrollmentYear ? String(student.enrollmentYear) : '',
      date_of_birth: toInputDate(student.dateOfBirth),
      gender: student.gender ?? '',
      phone: student.phone ?? '',
      email: student.email ?? '',
      address: student.address ?? '',
      status: student.status,
    })
    setFormOpen(true)
  }

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = {
        student_number: form.student_number.trim(),
        first_name: form.first_name.trim(),
        middle_name: form.middle_name.trim() || null,
        last_name: form.last_name.trim(),
        program_id: form.program_id ? Number(form.program_id) : null,
        class_group_id: form.class_group_id ? Number(form.class_group_id) : null,
        enrollment_year: form.enrollment_year ? Number(form.enrollment_year) : null,
        date_of_birth: form.date_of_birth || null,
        gender: form.gender || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        status: form.status,
      }
      if (editingStudent) {
        await adminApi.put(`/students/${encodeURIComponent(editingStudent.studentNumber)}`, payload)
        setSuccess(`Updated student ${editingStudent.studentNumber}.`)
      } else {
        await adminApi.post('/students', payload)
        setSuccess(`Registered new student ${payload.student_number}.`)
      }
      setFormOpen(false)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student record.')
    } finally {
      setSaving(false)
    }
  }

  const handleImportCsv = async () => {
    setImporting(true)
    setError('')
    try {
      const res = await adminApi.post<{ inserted: number; errors: number }>('/students/import', {
        csv: csvText,
        source_file: 'admin-import.csv',
      })
      setSuccess(`Import complete: ${res.inserted} inserted, ${res.errors} skipped with errors.`)
      setImportOpen(false)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed.')
    } finally {
      setImporting(false)
    }
  }

  const openProfile = async (student: StudentRecord) => {
    setProfileOpen(true)
    setProfileTab('info')
    setProfileLoading(true)
    try {
      const [detail, att, grd, docs] = await Promise.all([
        adminApi.get<{ student: StudentRecord; academicEnrollments: any[] }>(`/students/${encodeURIComponent(student.studentNumber)}`),
        adminApi.get<{ report: any[] }>(`/attendance/report?student_id=${student.id}`).catch(() => ({ report: [] })),
        adminApi.get<{ grades: any[] }>('/grades').catch(() => ({ grades: [] })),
        adminApi.get<{ documents: any[] }>(`/student-documents?student_id=${student.id}`).catch(() => ({ documents: [] })),
      ])
      setProfileData({
        student: detail.student,
        academicEnrollments: detail.academicEnrollments ?? [],
        attendance: att.report ?? [],
        grades: (grd.grades ?? []).filter((g: any) => g.student_id === student.id),
        documents: docs.documents ?? [],
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student profile.')
      setProfileOpen(false)
    } finally {
      setProfileLoading(false)
    }
  }

  const handleAddStudentDocument = async () => {
    if (!profileData || !docName.trim()) return
    try {
      await adminApi.post('/student-documents', {
        student_id: profileData.student.id,
        document_type: docType,
        file_name: docName.trim(),
      })
      setDocName('')
      await openProfile(profileData.student)
      setSuccess('Student document record saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save student document.')
    }
  }

  const handleStatusConfirm = async () => {
    if (!statusTarget) return
    setBusyStatus(true)
    try {
      await adminApi.patch(`/students/${encodeURIComponent(statusTarget.student.studentNumber)}/status`, {
        status: statusTarget.nextStatus,
      })
      setSuccess(`Student ${statusTarget.student.studentNumber} marked as ${statusTarget.nextStatus}.`)
      setStatusTarget(null)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update student status.')
    } finally {
      setBusyStatus(false)
    }
  }

  const programCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of students) {
      map.set(s.program, (map.get(s.program) ?? 0) + 1)
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
  }, [students])

  const columns: DataColumn<StudentRecord>[] = [
    {
      key: 'studentNumber',
      label: 'Student',
      sortValue: (r) => r.name,
      exportValue: (r) => `${r.studentNumber} - ${r.name}`,
      render: (r) => (
        <div>
          <div className="fw-semibold">{r.name}</div>
          <div className="text-secondary small">{r.studentNumber}</div>
        </div>
      ),
    },
    {
      key: 'program',
      label: 'Department / Program',
      sortValue: (r) => r.program,
      exportValue: (r) => `${r.departmentName ?? ''} / ${r.program}`,
      render: (r) => (
        <div>
          <div>{r.program}</div>
          <div className="text-secondary small">{r.departmentName ?? 'General'}</div>
        </div>
      ),
    },
    {
      key: 'cohort',
      label: 'Cohort / Year',
      sortValue: (r) => r.enrollmentYear ?? 0,
      exportValue: (r) => r.classGroupName ?? r.enrollmentYear ?? '',
      render: (r) => (
        <div>
          <div>{r.classGroupName ?? 'Unassigned'}</div>
          <div className="text-secondary small">Intake {r.enrollmentYear ?? '—'}</div>
        </div>
      ),
    },
    {
      key: 'contact',
      label: 'Contact',
      exportValue: (r) => r.email ?? r.phone ?? '',
      render: (r) => (
        <div className="small">
          <div>{r.email ?? '—'}</div>
          <div className="text-secondary">{r.phone ?? '—'}</div>
        </div>
      ),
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
      label: 'Actions',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => openProfile(r)} title="View Profile">
            <IconEye size={15} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => openEdit(r)} title="Edit">
            <IconEdit size={15} />
          </button>
          <div className="dropdown">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              title="Change status (suspend, graduate, withdraw)"
              onClick={() =>
                setStatusTarget({
                  student: r,
                  nextStatus: r.status === 'active' ? 'graduated' : 'active',
                })
              }
            >
              <IconTransfer size={15} />
            </button>
          </div>
        </div>
      ),
    },
  ]

  const activeCount = students.filter((s) => s.status === 'active').length
  const graduatedCount = students.filter((s) => s.status === 'graduated').length
  const flaggedCount = students.filter((s) => s.status === 'suspended' || s.status === 'withdrawn').length

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Student Management"
          subtitle="Directory, registration, academic profiles, status transitions, and progression analytics"
          actions={
            <>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setImportOpen(true)}>
                <IconFileUpload size={16} className="me-1" /> Bulk CSV Import
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                <IconPlus size={16} className="me-1" /> Register Student
              </button>
            </>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Total Students" value={students.length} icon={IconSchool} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Active Students" value={activeCount} icon={IconUserCheck} color="green" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Graduated" value={graduatedCount} icon={IconSchool} color="purple" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Suspended / Withdrawn" value={flaggedCount} icon={IconUserOff} color="orange" />
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : (
          <>
            <DataTable
              rows={filteredStudents}
              columns={columns}
              rowKey={(r) => r.id}
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search by name, ID, email..."
              exportFileName="st-anthonys-students.csv"
              filterSlot={
                <div className="row g-2">
                  <div className="col-sm-6 col-md-3">
                    <select className="form-select form-select-sm" value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)}>
                      <option value="">All Departments</option>
                      {lookups?.departments.map((d) => (
                        <option key={d.department_id} value={d.department_id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-sm-6 col-md-3">
                    <select className="form-select form-select-sm" value={programFilter} onChange={(e) => setProgramFilter(e.target.value)}>
                      <option value="">All Programs</option>
                      {lookups?.programs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-sm-6 col-md-3">
                    <select className="form-select form-select-sm" value={cohortFilter} onChange={(e) => setCohortFilter(e.target.value)}>
                      <option value="">All Cohorts</option>
                      {lookups?.classGroups.map((cg) => (
                        <option key={cg.class_group_id} value={cg.class_group_id}>
                          {cg.group_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-sm-6 col-md-3">
                    <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="graduated">Graduated</option>
                      <option value="suspended">Suspended</option>
                      <option value="withdrawn">Withdrawn</option>
                    </select>
                  </div>
                </div>
              }
            />

            {/* Enrollment & Progression Analytics */}
            <div className="row row-cards mt-3">
              <div className="col-lg-5">
                <div className="card h-100">
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <h2 className="card-title mb-0">Enrollment by Program</h2>
                    <span className="badge bg-green-lt text-green">Live DB</span>
                  </div>
                  <div className="card-body">
                    <SimpleBarChart data={programCounts} />
                  </div>
                </div>
              </div>
              <div className="col-lg-7">
                <div className="card h-100">
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <h2 className="card-title mb-0">Progression &amp; Graduation Eligibility</h2>
                    <span className="badge bg-yellow-lt text-yellow">Placeholder Data</span>
                  </div>
                  <div className="card-body">
                    <PlaceholderBanner message="Credit-audit and automated GPA progression rules are not yet exposed by the backend. Sample eligibility records are shown for layout preview." />
                    <div className="table-responsive">
                      <table className="table table-sm table-vcenter">
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th>Program</th>
                            <th>Credits</th>
                            <th>GPA</th>
                            <th>Eligibility</th>
                          </tr>
                        </thead>
                        <tbody>
                          {PLACEHOLDER_PROGRESSION_ELIGIBILITY.map((row) => (
                            <tr key={row.studentNumber}>
                              <td>
                                <div className="fw-medium">{row.studentName}</div>
                                <div className="text-secondary small">{row.studentNumber}</div>
                              </td>
                              <td>{row.program}</td>
                              <td>
                                {row.creditsEarned} / {row.creditsRequired}
                              </td>
                              <td>{row.gpa.toFixed(2)}</td>
                              <td>
                                <span className="badge bg-blue-lt text-blue">{row.status}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Register / Edit Student Modal */}
        <Modal
          open={formOpen}
          title={editingStudent ? `Edit Student · ${editingStudent.studentNumber}` : 'Register New Student'}
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button type="submit" form="student-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingStudent ? 'Save Changes' : 'Register Student'}
              </button>
            </>
          }
        >
          <form id="student-form" onSubmit={handleSaveStudent} className="row g-3">
            <div className="col-md-4">
              <label className="form-label required">Student Number</label>
              <input
                className="form-control"
                required
                disabled={Boolean(editingStudent)}
                value={form.student_number}
                onChange={(e) => setForm({ ...form, student_number: e.target.value })}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label required">First Name</label>
              <input
                className="form-control"
                required
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label required">Last Name</label>
              <input
                className="form-control"
                required
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Middle Name</label>
              <input
                className="form-control"
                value={form.middle_name}
                onChange={(e) => setForm({ ...form, middle_name: e.target.value })}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Program</label>
              <select
                className="form-select"
                value={form.program_id}
                onChange={(e) => setForm({ ...form, program_id: e.target.value })}
              >
                <option value="">Not assigned</option>
                {lookups?.programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Class Group / Cohort</label>
              <select
                className="form-select"
                value={form.class_group_id}
                onChange={(e) => setForm({ ...form, class_group_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {lookups?.classGroups.map((cg) => (
                  <option key={cg.class_group_id} value={cg.class_group_id}>
                    {cg.group_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label">Enrollment Year</label>
              <input
                type="number"
                className="form-control"
                value={form.enrollment_year}
                onChange={(e) => setForm({ ...form, enrollment_year: e.target.value })}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Date of Birth</label>
              <input
                type="date"
                className="form-control"
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Gender</label>
              <select className="form-select" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="">Select</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label">Status</label>
              <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="graduated">Graduated</option>
                <option value="suspended">Suspended</option>
                <option value="withdrawn">Withdrawn</option>
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="form-control"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Phone</label>
              <input
                className="form-control"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="col-12">
              <label className="form-label">Address</label>
              <input
                className="form-control"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </form>
        </Modal>

        {/* Bulk CSV Import Modal */}
        <Modal
          open={importOpen}
          title="Bulk Student CSV Import"
          onClose={() => setImportOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setImportOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleImportCsv} disabled={importing}>
                {importing ? 'Importing...' : 'Run Import'}
              </button>
            </>
          }
        >
          <p className="text-secondary small">
            Paste CSV rows with header <code>student_number,first_name,last_name,program,enrollment_year,email,phone</code>.
            Duplicate names/contacts are automatically flagged and skipped by the backend.
          </p>
          <textarea
            className="form-control font-monospace"
            rows={8}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
          />
        </Modal>

        {/* Student Profile Modal */}
        <Modal
          open={profileOpen}
          title={profileData ? `${profileData.student.name} (${profileData.student.studentNumber})` : 'Student Profile'}
          onClose={() => setProfileOpen(false)}
          size="xl"
        >
          {profileLoading || !profileData ? (
            <LoadingState message="Loading student profile..." />
          ) : (
            <>
              <ul className="nav nav-tabs mb-3">
                {(['info', 'history', 'attendance', 'grades', 'documents'] as const).map((tab) => (
                  <li className="nav-item" key={tab}>
                    <button
                      type="button"
                      className={`nav-link${profileTab === tab ? ' active' : ''}`}
                      onClick={() => setProfileTab(tab)}
                    >
                      {tab === 'info'
                        ? 'Personal Info'
                        : tab === 'history'
                          ? 'Academic History'
                          : tab === 'attendance'
                            ? 'Attendance'
                            : tab === 'grades'
                              ? 'Grades'
                              : 'Documents'}
                    </button>
                  </li>
                ))}
              </ul>

              {profileTab === 'info' && (
                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="datagrid">
                      <div className="datagrid-item">
                        <div className="datagrid-title">Full Name</div>
                        <div className="datagrid-content">{profileData.student.name}</div>
                      </div>
                      <div className="datagrid-item">
                        <div className="datagrid-title">Program</div>
                        <div className="datagrid-content">{profileData.student.program}</div>
                      </div>
                      <div className="datagrid-item">
                        <div className="datagrid-title">Cohort / Class</div>
                        <div className="datagrid-content">{profileData.student.classGroupName ?? '—'}</div>
                      </div>
                      <div className="datagrid-item">
                        <div className="datagrid-title">Status</div>
                        <div className="datagrid-content">
                          <StatusBadge status={profileData.student.status} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="datagrid">
                      <div className="datagrid-item">
                        <div className="datagrid-title">Email</div>
                        <div className="datagrid-content">{profileData.student.email ?? '—'}</div>
                      </div>
                      <div className="datagrid-item">
                        <div className="datagrid-title">Phone</div>
                        <div className="datagrid-content">{profileData.student.phone ?? '—'}</div>
                      </div>
                      <div className="datagrid-item">
                        <div className="datagrid-title">Date of Birth</div>
                        <div className="datagrid-content">{formatDate(profileData.student.dateOfBirth)}</div>
                      </div>
                      <div className="datagrid-item">
                        <div className="datagrid-title">Address</div>
                        <div className="datagrid-content">{profileData.student.address ?? '—'}</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {profileTab === 'history' && (
                <div className="table-responsive">
                  <table className="table table-vcenter">
                    <thead>
                      <tr>
                        <th>Academic Year</th>
                        <th>Program</th>
                        <th>Class Group</th>
                        <th>Level</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profileData.academicEnrollments.length ? (
                        profileData.academicEnrollments.map((ae) => (
                          <tr key={ae.id}>
                            <td>{ae.academicYearName ?? '—'}</td>
                            <td>{ae.programName ?? '—'}</td>
                            <td>{ae.classGroupName ?? '—'}</td>
                            <td>Year {ae.levelNumber}</td>
                            <td>
                              <StatusBadge status={ae.enrollmentStatus} />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="text-secondary text-center py-3">
                            No academic enrollment history recorded.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {profileTab === 'attendance' && (
                <div className="table-responsive">
                  <table className="table table-vcenter">
                    <thead>
                      <tr>
                        <th>Course</th>
                        <th>Sessions</th>
                        <th>Attendance Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profileData.attendance.length ? (
                        profileData.attendance.map((a) => (
                          <tr key={a.courseCode}>
                            <td>
                              {a.courseCode} · {a.courseTitle}
                            </td>
                            <td>{a.totalSessions}</td>
                            <td>
                              <span className={`badge ${a.attendanceRate < 75 ? 'bg-red-lt text-red' : 'bg-green-lt text-green'}`}>
                                {a.attendanceRate}%
                              </span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="text-secondary text-center py-3">
                            No attendance records found for this student.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {profileTab === 'grades' && (
                <div className="table-responsive">
                  <table className="table table-vcenter">
                    <thead>
                      <tr>
                        <th>Assessment</th>
                        <th>Score</th>
                        <th>Workflow Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profileData.grades.length ? (
                        profileData.grades.map((g) => (
                          <tr key={g.grade_id}>
                            <td>{g.assessment_title}</td>
                            <td>
                              {g.score ?? '—'} / {g.max_score}
                            </td>
                            <td>
                              <StatusBadge status={g.workflow_status} />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="text-secondary text-center py-3">
                            No grade records found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {profileTab === 'documents' && (
                <div>
                  <div className="row g-2 mb-3">
                    <div className="col-md-4">
                      <select className="form-select form-select-sm" value={docType} onChange={(e) => setDocType(e.target.value)}>
                        <option value="Transcript">Transcript</option>
                        <option value="Enrollment Letter">Enrollment Letter</option>
                        <option value="ID Card">ID Card</option>
                        <option value="Clearance">Clearance</option>
                      </select>
                    </div>
                    <div className="col-md-5">
                      <input
                        className="form-control form-control-sm"
                        placeholder="Document file name (e.g. transcript-2025.pdf)"
                        value={docName}
                        onChange={(e) => setDocName(e.target.value)}
                      />
                    </div>
                    <div className="col-md-3">
                      <button type="button" className="btn btn-sm btn-primary w-100" onClick={handleAddStudentDocument}>
                        Record Document
                      </button>
                    </div>
                  </div>
                  <table className="table table-vcenter">
                    <thead>
                      <tr>
                        <th>Type</th>
                        <th>File Name</th>
                        <th>Generated</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profileData.documents.length ? (
                        profileData.documents.map((d) => (
                          <tr key={d.document_id}>
                            <td>{d.document_type}</td>
                            <td>{d.file_name}</td>
                            <td>{formatDate(d.generated_at)}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="text-secondary text-center py-3">
                            No student documents recorded.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Modal>

        {/* Status Transition Modal */}
        <Modal
          open={Boolean(statusTarget)}
          title={statusTarget ? `Transition Status · ${statusTarget.student.name}` : ''}
          onClose={() => setStatusTarget(null)}
          size="sm"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setStatusTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleStatusConfirm} disabled={busyStatus}>
                {busyStatus ? 'Updating...' : 'Update Status'}
              </button>
            </>
          }
        >
          {statusTarget && (
            <div>
              <label className="form-label">Select New Enrollment Status</label>
              <select
                className="form-select"
                value={statusTarget.nextStatus}
                onChange={(e) => setStatusTarget({ ...statusTarget, nextStatus: e.target.value })}
              >
                <option value="active">Active (Re-activate / Promoted)</option>
                <option value="graduated">Graduated</option>
                <option value="suspended">Suspended</option>
                <option value="withdrawn">Withdrawn / Transferred Out</option>
              </select>
            </div>
          )}
        </Modal>
      </div>
    </div>
  )
}
