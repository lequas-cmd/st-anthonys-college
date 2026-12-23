import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  IconBriefcase,
  IconCertificate,
  IconCheck,
  IconEdit,
  IconEye,
  IconPlus,
  IconTrash,
  IconUserCheck,
  IconUsers,
  IconX,
} from '@tabler/icons-react'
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
import { adminApi, formatDate, toInputDate } from '../services/adminApi'
import type { LookupsResponse, StaffRecord } from '../types/admin'

type StaffFormState = {
  employee_number: string
  first_name: string
  last_name: string
  department_id: string
  email: string
  phone: string
  hire_date: string
  status: string
}

const emptyStaffForm: StaffFormState = {
  employee_number: '',
  first_name: '',
  last_name: '',
  department_id: '',
  email: '',
  phone: '',
  hire_date: '',
  status: 'active',
}

export default function StaffPage() {
  const [staff, setStaff] = useState<StaffRecord[]>([])
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [assignments, setAssignments] = useState<Array<any>>([])
  const [leaveRequests, setLeaveRequests] = useState<Array<any>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [tab, setTab] = useState<'directory' | 'workload' | 'leave' | 'analytics'>('directory')
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Form Modal
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<StaffRecord | null>(null)
  const [form, setForm] = useState<StaffFormState>(emptyStaffForm)
  const [saving, setSaving] = useState(false)

  // Profile Modal
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profile, setProfile] = useState<{
    staff: StaffRecord
    qualifications: Array<any>
    assignments: Array<any>
    leaveRequests: Array<any>
    attendance: Array<any>
  } | null>(null)

  // Add qualification inside profile
  const [qualName, setQualName] = useState('')
  const [qualField, setQualField] = useState('')
  const [qualInst, setQualInst] = useState('')
  const [qualYear, setQualYear] = useState('')

  // New teaching assignment modal
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignTeacherId, setAssignTeacherId] = useState('')
  const [assignOfferingId, setAssignOfferingId] = useState('')
  const [assignRole, setAssignRole] = useState('primary')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [staffRes, lkpRes, assignRes, leaveRes] = await Promise.all([
        adminApi.get<{ staff: StaffRecord[] }>('/staff?limit=200'),
        adminApi.getLookups(),
        adminApi.get<{ assignments: any[] }>('/teaching-assignments').catch(() => ({ assignments: [] })),
        adminApi.get<{ leaveRequests: any[] }>('/staff/leave-requests').catch(() => ({ leaveRequests: [] })),
      ])
      setStaff(staffRes.staff)
      setLookups(lkpRes)
      setAssignments(assignRes.assignments ?? [])
      setLeaveRequests(leaveRes.leaveRequests ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff records.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase()
    return staff.filter((s) => {
      if (departmentFilter && String(s.departmentId ?? '') !== departmentFilter) return false
      if (statusFilter && s.status !== statusFilter) return false
      if (q) {
        const hay = `${s.employeeNumber} ${s.name} ${s.department} ${s.email ?? ''} ${s.phone ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [staff, departmentFilter, statusFilter, search])

  const openCreate = () => {
    setEditing(null)
    setForm({
      ...emptyStaffForm,
      employee_number: `STF-${String(staff.length + 101).padStart(3, '0')}`,
    })
    setFormOpen(true)
  }

  const openEdit = (member: StaffRecord) => {
    setEditing(member)
    setForm({
      employee_number: member.employeeNumber,
      first_name: member.firstName,
      last_name: member.lastName,
      department_id: member.departmentId ? String(member.departmentId) : '',
      email: member.email ?? '',
      phone: member.phone ?? '',
      hire_date: toInputDate(member.hireDate),
      status: member.status,
    })
    setFormOpen(true)
  }

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const deptObj = lookups?.departments.find((d) => String(d.department_id) === form.department_id)
      const payload = {
        employee_number: form.employee_number.trim(),
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        department_id: form.department_id ? Number(form.department_id) : null,
        department: deptObj?.name ?? 'Academic Affairs',
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        hire_date: form.hire_date || null,
        status: form.status,
      }
      if (editing) {
        await adminApi.put(`/staff/${encodeURIComponent(editing.employeeNumber)}`, payload)
        setSuccess(`Updated staff profile ${editing.employeeNumber}.`)
      } else {
        await adminApi.post('/teachers', payload)
        setSuccess(`Registered staff member ${payload.employee_number}.`)
      }
      setFormOpen(false)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save staff record.')
    } finally {
      setSaving(false)
    }
  }

  const openProfile = async (member: StaffRecord) => {
    setProfileOpen(true)
    setProfileLoading(true)
    try {
      const res = await adminApi.get<any>(`/staff/${encodeURIComponent(member.employeeNumber)}`)
      setProfile(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff profile.')
      setProfileOpen(false)
    } finally {
      setProfileLoading(false)
    }
  }

  const handleAddQualification = async () => {
    if (!profile || !qualName.trim()) return
    try {
      await adminApi.post('/qualifications', {
        teacher_id: profile.staff.id,
        qualification: qualName.trim(),
        field_of_study: qualField.trim() || null,
        institution: qualInst.trim() || null,
        year_completed: qualYear ? Number(qualYear) : null,
      })
      setQualName('')
      setQualField('')
      setQualInst('')
      setQualYear('')
      await openProfile(profile.staff)
      setSuccess('Qualification added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add qualification.')
    }
  }

  const handleDeleteQualification = async (id: number) => {
    if (!profile) return
    try {
      await adminApi.delete(`/qualifications/${id}`)
      await openProfile(profile.staff)
      setSuccess('Qualification removed.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove qualification.')
    }
  }

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!assignTeacherId || !assignOfferingId) return
    try {
      await adminApi.post('/teaching-assignments', {
        teacher_id: Number(assignTeacherId),
        offering_id: Number(assignOfferingId),
        assignment_role: assignRole,
        is_active: 1,
      })
      setAssignOpen(false)
      setSuccess('Teaching assignment created.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign teacher.')
    }
  }

  const handleDeleteAssignment = async (id: number) => {
    try {
      await adminApi.delete(`/teaching-assignments/${id}`)
      setSuccess('Teaching assignment removed.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove teaching assignment.')
    }
  }

  const handleReviewLeave = async (leaveId: number, status: 'approved' | 'rejected') => {
    try {
      await adminApi.patch(`/staff/leave/${leaveId}`, { status })
      setSuccess(`Leave request #${leaveId} ${status}.`)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update leave request.')
    }
  }

  const deptCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of staff) {
      map.set(s.department, (map.get(s.department) ?? 0) + 1)
    }
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }))
  }, [staff])

  const workloadCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of assignments) {
      const name = a.teacher_name || `${a.first_name ?? ''} ${a.last_name ?? ''}`.trim() || `Teacher #${a.teacher_id}`
      map.set(name, (map.get(name) ?? 0) + 1)
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)
  }, [assignments])

  const columns: DataColumn<StaffRecord>[] = [
    {
      key: 'name',
      label: 'Staff Member',
      sortValue: (r) => r.name,
      exportValue: (r) => `${r.employeeNumber} - ${r.name}`,
      render: (r) => (
        <div>
          <div className="fw-semibold">{r.name}</div>
          <div className="text-secondary small">{r.employeeNumber}</div>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      sortValue: (r) => r.department,
      exportValue: (r) => r.department,
      render: (r) => r.department,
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
      key: 'hireDate',
      label: 'Hire Date',
      sortValue: (r) => r.hireDate ?? '',
      exportValue: (r) => formatDate(r.hireDate),
      render: (r) => formatDate(r.hireDate),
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
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => openProfile(r)} title="Profile & Qualifications">
            <IconEye size={15} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => openEdit(r)} title="Edit">
            <IconEdit size={15} />
          </button>
        </div>
      ),
    },
  ]

  const activeCount = staff.filter((s) => s.status === 'active').length
  const onLeaveCount = staff.filter((s) => s.status === 'on_leave').length
  const pendingLeaves = leaveRequests.filter((l) => l.status === 'pending').length

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Staff Management"
          subtitle="Directory, employment records, qualifications, teaching workload, and leave approvals"
          actions={
            <>
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setAssignOpen(true)}>
                <IconBriefcase size={16} className="me-1" /> Assign Course Load
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                <IconPlus size={16} className="me-1" /> Add Staff Member
              </button>
            </>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Total Staff" value={staff.length} icon={IconUsers} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Active Staff" value={activeCount} icon={IconUserCheck} color="green" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Teaching Assignments" value={assignments.length} icon={IconBriefcase} color="azure" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="On Leave / Pending Requests" value={`${onLeaveCount} / ${pendingLeaves}`} icon={IconCertificate} color="orange" />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'directory' ? ' active' : ''}`} onClick={() => setTab('directory')}>
              Staff Directory
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'workload' ? ' active' : ''}`} onClick={() => setTab('workload')}>
              Teaching Workload ({assignments.length})
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'leave' ? ' active' : ''}`} onClick={() => setTab('leave')}>
              Leave Requests ({pendingLeaves} pending)
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'analytics' ? ' active' : ''}`} onClick={() => setTab('analytics')}>
              Staff Analytics
            </button>
          </li>
        </ul>

        {loading ? (
          <LoadingState />
        ) : tab === 'directory' ? (
          <DataTable
            rows={filteredStaff}
            columns={columns}
            rowKey={(r) => r.id}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search staff by name or ID..."
            exportFileName="st-anthonys-staff.csv"
            filterSlot={
              <div className="row g-2">
                <div className="col-sm-6 col-md-4">
                  <select className="form-select form-select-sm" value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)}>
                    <option value="">All Departments</option>
                    {lookups?.departments.map((d) => (
                      <option key={d.department_id} value={d.department_id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-sm-6 col-md-4">
                  <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="on_leave">On Leave</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
            }
          />
        ) : tab === 'workload' ? (
          <div className="card">
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Instructor</th>
                    <th>Course Offering</th>
                    <th>Semester</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.length ? (
                    assignments.map((a) => (
                      <tr key={a.assignment_id}>
                        <td className="fw-medium">{a.teacher_name || `${a.first_name ?? ''} ${a.last_name ?? ''}`}</td>
                        <td>
                          {a.course_code} · {a.course_title} (Sec {a.section})
                        </td>
                        <td>{a.semester_name ?? '—'}</td>
                        <td className="text-capitalize">{a.assignment_role}</td>
                        <td>
                          <StatusBadge status={a.is_active ? 'active' : 'inactive'} />
                        </td>
                        <td className="text-end">
                          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteAssignment(a.assignment_id)}>
                            <IconTrash size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="text-center text-secondary py-4">
                        No teaching assignments recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'leave' ? (
          <div className="card">
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Leave Type</th>
                    <th>Period</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {leaveRequests.length ? (
                    leaveRequests.map((lr) => (
                      <tr key={lr.leave_id}>
                        <td className="fw-medium">{lr.staff_name || lr.employee_number || `Staff #${lr.staff_id}`}</td>
                        <td>{lr.leave_type}</td>
                        <td>
                          {formatDate(lr.start_date)} – {formatDate(lr.end_date)}
                        </td>
                        <td className="text-secondary">{lr.reason ?? '—'}</td>
                        <td>
                          <StatusBadge status={lr.status} />
                        </td>
                        <td>
                          {lr.status === 'pending' && (
                            <div className="btn-list flex-nowrap">
                              <button type="button" className="btn btn-sm btn-success" onClick={() => handleReviewLeave(lr.leave_id, 'approved')}>
                                <IconCheck size={14} />
                              </button>
                              <button type="button" className="btn btn-sm btn-danger" onClick={() => handleReviewLeave(lr.leave_id, 'rejected')}>
                                <IconX size={14} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="text-center text-secondary py-4">
                        No staff leave requests found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="row row-cards">
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header">
                  <h2 className="card-title mb-0">Staff by Department</h2>
                </div>
                <div className="card-body">
                  <SimpleBarChart data={deptCounts} color="#206bc4" />
                </div>
              </div>
            </div>
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header">
                  <h2 className="card-title mb-0">Course Load per Instructor</h2>
                </div>
                <div className="card-body">
                  <SimpleBarChart data={workloadCounts} color="#2fb344" unit=" courses" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Add / Edit Staff Modal */}
        <Modal
          open={formOpen}
          title={editing ? `Edit Staff · ${editing.employeeNumber}` : 'Register Staff Member'}
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button type="submit" form="staff-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Staff Record'}
              </button>
            </>
          }
        >
          <form id="staff-form" onSubmit={handleSaveStaff} className="row g-3">
            <div className="col-md-4">
              <label className="form-label required">Employee Number</label>
              <input
                className="form-control"
                required
                disabled={Boolean(editing)}
                value={form.employee_number}
                onChange={(e) => setForm({ ...form, employee_number: e.target.value })}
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
            <div className="col-md-6">
              <label className="form-label">Department</label>
              <select
                className="form-select"
                value={form.department_id}
                onChange={(e) => setForm({ ...form, department_id: e.target.value })}
              >
                <option value="">Academic Affairs</option>
                {lookups?.departments.map((d) => (
                  <option key={d.department_id} value={d.department_id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label">Hire Date</label>
              <input
                type="date"
                className="form-control"
                value={form.hire_date}
                onChange={(e) => setForm({ ...form, hire_date: e.target.value })}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Status</label>
              <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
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
          </form>
        </Modal>

        {/* Staff Profile Modal */}
        <Modal
          open={profileOpen}
          title={profile ? `${profile.staff.name} (${profile.staff.employeeNumber})` : 'Staff Profile'}
          onClose={() => setProfileOpen(false)}
          size="xl"
        >
          {profileLoading || !profile ? (
            <LoadingState message="Loading staff profile..." />
          ) : (
            <div className="d-flex flex-column gap-4">
              <div className="datagrid">
                <div className="datagrid-item">
                  <div className="datagrid-title">Department</div>
                  <div className="datagrid-content">{profile.staff.department}</div>
                </div>
                <div className="datagrid-item">
                  <div className="datagrid-title">Email</div>
                  <div className="datagrid-content">{profile.staff.email ?? '—'}</div>
                </div>
                <div className="datagrid-item">
                  <div className="datagrid-title">Hire Date</div>
                  <div className="datagrid-content">{formatDate(profile.staff.hireDate)}</div>
                </div>
                <div className="datagrid-item">
                  <div className="datagrid-title">Status</div>
                  <div className="datagrid-content">
                    <StatusBadge status={profile.staff.status} />
                  </div>
                </div>
              </div>

              <div>
                <h4 className="mb-2">Qualifications &amp; Credentials</h4>
                <div className="row g-2 mb-2">
                  <div className="col-md-3">
                    <input className="form-control form-control-sm" placeholder="Degree / Cert" value={qualName} onChange={(e) => setQualName(e.target.value)} />
                  </div>
                  <div className="col-md-3">
                    <input className="form-control form-control-sm" placeholder="Field of Study" value={qualField} onChange={(e) => setQualField(e.target.value)} />
                  </div>
                  <div className="col-md-3">
                    <input className="form-control form-control-sm" placeholder="Institution" value={qualInst} onChange={(e) => setQualInst(e.target.value)} />
                  </div>
                  <div className="col-md-2">
                    <input className="form-control form-control-sm" type="number" placeholder="Year" value={qualYear} onChange={(e) => setQualYear(e.target.value)} />
                  </div>
                  <div className="col-md-1">
                    <button type="button" className="btn btn-sm btn-primary w-100" onClick={handleAddQualification}>
                      Add
                    </button>
                  </div>
                </div>
                <table className="table table-sm table-vcenter">
                  <thead>
                    <tr>
                      <th>Qualification</th>
                      <th>Field</th>
                      <th>Institution</th>
                      <th>Year</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.qualifications.length ? (
                      profile.qualifications.map((q) => (
                        <tr key={q.id}>
                          <td>{q.qualification}</td>
                          <td>{q.fieldOfStudy ?? '—'}</td>
                          <td>{q.institution ?? '—'}</td>
                          <td>{q.yearCompleted ?? '—'}</td>
                          <td className="text-end">
                            <button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => handleDeleteQualification(q.id)}>
                              <IconTrash size={14} />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="text-secondary text-center py-2">
                          No qualifications recorded.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div>
                <h4 className="mb-2">Teaching Assignments ({profile.assignments.length})</h4>
                <table className="table table-sm table-vcenter">
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th>Section</th>
                      <th>Semester</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.assignments.length ? (
                      profile.assignments.map((a) => (
                        <tr key={a.id}>
                          <td>
                            {a.courseCode} · {a.courseTitle}
                          </td>
                          <td>{a.section}</td>
                          <td>{a.semester}</td>
                          <td className="text-capitalize">{a.role}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="text-secondary text-center py-2">
                          No active teaching assignments.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Modal>

        {/* Assign Course Load Modal */}
        <Modal
          open={assignOpen}
          title="Assign Instructor to Course Offering"
          onClose={() => setAssignOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setAssignOpen(false)}>
                Cancel
              </button>
              <button type="submit" form="assign-form" className="btn btn-primary">
                Save Assignment
              </button>
            </>
          }
        >
          <form id="assign-form" onSubmit={handleCreateAssignment} className="row g-3">
            <div className="col-12">
              <label className="form-label required">Instructor</label>
              <select className="form-select" required value={assignTeacherId} onChange={(e) => setAssignTeacherId(e.target.value)}>
                <option value="">Select staff member...</option>
                {lookups?.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.employee_number})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12">
              <label className="form-label required">Course Offering</label>
              <select className="form-select" required value={assignOfferingId} onChange={(e) => setAssignOfferingId(e.target.value)}>
                <option value="">Select offering...</option>
                {lookups?.offerings.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.course_code} · {o.course_title} (Sec {o.section} - {o.semester_name})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12">
              <label className="form-label">Assignment Role</label>
              <select className="form-select" value={assignRole} onChange={(e) => setAssignRole(e.target.value)}>
                <option value="primary">Primary Instructor</option>
                <option value="co_instructor">Co-Instructor</option>
                <option value="lab_assistant">Lab Assistant</option>
              </select>
            </div>
          </form>
        </Modal>
      </div>
    </div>
  )
}
